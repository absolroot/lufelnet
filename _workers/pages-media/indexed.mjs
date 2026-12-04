import { canRead } from './budget.mjs';

const INDEX = 'https://lufel.net/assets/pages-media-index.json';
const RAW = 'https://raw.githubusercontent.com/absolroot/lufelnet/';
const BROWSER_CACHE = 'public, max-age=14400';
let snapshot;
let pending;

export async function mediaIndex(fresh = false) {
    if (!fresh && snapshot?.expires > Date.now()) return snapshot.value;
    if (!fresh && pending) return pending;
    async function load() {
        const response = await fetch(INDEX, fresh ? { cache: 'no-store' } : {
            cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 30, '404': 0, '500-599': 0 } }
        });
        if (!response.ok) {
            if (response.status === 404 && !snapshot) snapshot = { value: null, expires: Date.now() + 30000 };
            return snapshot?.value;
        }
        const value = await response.json();
        if (value.version !== 1 || !/^[a-f0-9]{40}$/.test(value.commit) ||
            typeof value.files !== 'object' || !value.files) return snapshot?.value;
        snapshot = { value, expires: Date.now() + 30000 };
        return value;
    }
    if (fresh) return load().catch(() => snapshot?.value);
    pending = load().catch(() => snapshot?.value).finally(() => { pending = null; });
    return pending;
}

export function entries(index, path) {
    const row = index && Object.hasOwn(index.files, path) && index.files[path];
    if (!Array.isArray(row)) return null;
    const [sha, size, key] = row;
    if (!/^[a-f0-9]{64}$/.test(sha) || !Number.isSafeInteger(size) || size < 1 ||
        (key !== null && key !== path && key !== 'objects/' + sha && !safeLegacyKey(key))) return null;
    return { sha, size, key, commit: index.commit };
}

function safeLegacyKey(key) {
    return typeof key === 'string' && (key.startsWith('assets/img/gallery/') ||
        key.startsWith('apps/guides/data/assets/') || key.startsWith('assets/media/')) &&
        key.split('/').every(part => part && !part.startsWith('.') && !part.includes('\\'));
}

function browserResponse(response) {
    const headers = new Headers(response.headers);
    headers.set('Cache-Control', BROWSER_CACHE);
    return new Response(response.body, { status: response.status, headers });
}

export async function serveIndexed(request, env, ctx, path, type, entry, rangeFor) {
    const url = new URL(request.url);
    const probe = url.searchParams.has('pages_media_verify');
    const etag = '"' + entry.sha + '"';
    const headers = new Headers({
        'Content-Type': type, 'Content-Length': String(entry.size), 'ETag': etag,
        'Accept-Ranges': 'bytes', 'Cache-Control': probe ? 'no-store' : BROWSER_CACHE,
        'X-LufelNet-Media': entry.key ? 'r2' : 'github', 'X-Content-Type-Options': 'nosniff'
    });

    const tags = request.headers.get('If-None-Match')?.split(',') || [];
    if (tags.some(tag => ['*', etag].includes(tag.trim().replace(/^W\//, '')))) {
        headers.delete('Content-Length');
        return new Response(null, { status: 304, headers });
    }
    if (request.method === 'HEAD') return new Response(null, { headers });

    const ifRange = request.headers.get('If-Range');
    const range = !ifRange || ifRange === etag ? rangeFor(request.headers.get('Range'), entry.size) : null;
    if (range === false) {
        headers.delete('Content-Length');
        headers.set('Content-Range', `bytes */${entry.size}`);
        return new Response(null, { status: 416, headers });
    }

    // The edge cache key uses the content digest; unrelated query strings share one copy.
    const cacheURL = new URL(url.pathname, url.origin);
    cacheURL.searchParams.set('lufelnet_media_digest', entry.sha);
    const cacheKey = new Request(cacheURL);
    const cache = probe ? null : globalThis.caches?.default;
    const readKey = range ? new Request(cacheURL, { headers: { Range: request.headers.get('Range') } }) : cacheKey;
    const cached = await cache?.match(readKey).catch(() => null);
    if (cached) return browserResponse(cached);

    let response;
    if (entry.key && await canRead(env)) {
        const object = await env.MEDIA.get(entry.key, range ? { range } : undefined).catch(() => null);
        if (object?.size === entry.size) {
            if (range) {
                headers.set('Content-Length', String(range.length));
                headers.set('Content-Range', `bytes ${range.offset}-${range.offset + range.length - 1}/${entry.size}`);
            }
            response = new Response(object.body, { status: range ? 206 : 200, headers });
        }
    }
    if (!response) {
        const source = RAW + entry.commit + '/' + path.split('/').map(encodeURIComponent).join('/');
        const rangeValue = range && `bytes=${range.offset}-${range.offset + range.length - 1}`;
        const upstream = await fetch(source, {
            headers: rangeValue ? { Range: rangeValue } : {}, signal: AbortSignal.timeout(10000)
        }).catch(() => null);
        if (!upstream || (upstream.status !== 200 && upstream.status !== 206)) return null;
        const length = upstream.headers.get('Content-Length');
        if (upstream.status === 206) {
            const expected = range && `bytes ${range.offset}-${range.offset + range.length - 1}/${entry.size}`;
            if (!expected || upstream.headers.get('Content-Range') !== expected) {
                await upstream.body?.cancel();
                return null;
            }
            headers.set('Content-Range', expected);
            headers.set('Content-Length', String(range.length));
        } else if (length && length !== String(entry.size) && !upstream.headers.has('Content-Encoding')) {
            await upstream.body?.cancel();
            return null;
        }
        headers.set('X-LufelNet-Media', 'github');
        response = new Response(upstream.body, { status: upstream.status, headers });
    }
    if (cache && response.status === 200) {
        const copy = response.clone();
        const cacheHeaders = new Headers(copy.headers);
        cacheHeaders.set('Cache-Control', 'public, max-age=31536000');
        ctx.waitUntil(cache.put(cacheKey, new Response(copy.body, { headers: cacheHeaders })).catch(() => {}));
    }
    return response;
}
