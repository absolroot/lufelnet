const GALLERY = 'assets/img/gallery/';
const GUIDES = 'apps/guides/data/assets/';
const TYPES = new Map([
    ['avif', 'image/avif'], ['gif', 'image/gif'], ['jpeg', 'image/jpeg'],
    ['jpg', 'image/jpeg'], ['png', 'image/png'], ['webp', 'image/webp']
]);

export function imagePath(pathname) {
    let parts;
    try {
        parts = pathname.slice(1).split('/').map(decodeURIComponent);
    } catch {
        return null;
    }
    if (parts.some(part => !part || part.startsWith('.') || /[/\\\u0000-\u001f]/.test(part))) return null;
    const path = parts.join('/');
    const name = parts.at(-1);
    const type = name.includes('.') && TYPES.get(name.split('.').at(-1).toLowerCase());
    if (!type) return null;
    const tail = path.slice(GALLERY.length);
    if (path.startsWith(GUIDES) || (path.startsWith(GALLERY) && (!tail.includes('/') || tail.startsWith('allout/')))) {
        return { path, type };
    }
    return null;
}

function rangeFor(value, size) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(value || '');
    if (!match) return null;
    const [, first, last] = match;
    if (!first && !last) return null;
    const offset = first ? Number(first) : Math.max(0, size - Number(last));
    const end = first && last ? Math.min(size - 1, Number(last)) : size - 1;
    if (offset > end || offset >= size) return false;
    return { offset, length: end - offset + 1 };
}

function objectHeaders(object, type) {
    return new Headers({
        'Content-Type': type,
        'Content-Length': String(object.size),
        'Last-Modified': object.uploaded.toUTCString(),
        'Cache-Control': 'public, max-age=14400',
        'Accept-Ranges': 'bytes',
        'ETag': object.httpEtag,
        'X-LufelNet-Media': 'r2',
        'X-Content-Type-Options': 'nosniff'
    });
}

async function fetchImage(request, bucket, image) {
    const { headers, method } = request;
    const probe = method === 'HEAD' || headers.has('If-None-Match') || headers.has('If-Modified-Since') || headers.has('Range');
    const object = await (probe ? bucket.head(image.path) : bucket.get(image.path));
    if (!object) return null;

    const output = objectHeaders(object, image.type);
    if (new URL(request.url).searchParams.has('pages_media_verify')) output.set('Cache-Control', 'no-store');
    const etags = headers.get('If-None-Match');
    const modified = Date.parse(headers.get('If-Modified-Since'));
    const timestamp = Math.floor(object.uploaded.getTime() / 1000) * 1000;
    if (etags ? etags.split(',').some(tag => ['*', object.httpEtag].includes(tag.trim().replace(/^W\//, '')))
        : Number.isFinite(modified) && modified >= timestamp) {
        output.delete('Content-Length');
        return new Response(null, { status: 304, headers: output });
    }
    if (method === 'HEAD') return new Response(null, { headers: output });
    if (!probe) return new Response(object.body, { headers: output });

    const ifRange = headers.get('If-Range');
    const range = !ifRange || ifRange === object.httpEtag || Date.parse(ifRange) >= timestamp
        ? rangeFor(headers.get('Range'), object.size) : null;
    if (range === false) {
        output.delete('Content-Length');
        output.set('Content-Range', `bytes */${object.size}`);
        return new Response(null, { status: 416, headers: output });
    }

    const body = await bucket.get(image.path, range ? { range } : undefined);
    if (!body) return null;
    if (!range) return new Response(body.body, { headers: objectHeaders(body, image.type) });
    output.set('Content-Length', String(range.length));
    output.set('Content-Range', `bytes ${range.offset}-${range.offset + range.length - 1}/${object.size}`);
    return new Response(body.body, { status: 206, headers: output });
}

export default {
    async fetch(request, env, ctx) {
        const url = new URL(request.url);
        const image = imagePath(url.pathname);
        if (!image || !['GET', 'HEAD'].includes(request.method)) return fetch(request);

        const cacheable = request.method === 'GET' && !url.searchParams.has('pages_media_verify') &&
            !['Range', 'If-None-Match', 'If-Modified-Since', 'Cache-Control'].some(name => request.headers.has(name));
        const cache = cacheable ? caches.default : null;
        try {
            const cached = await cache?.match(request);
            if (cached) return cached;
            const result = await fetchImage(request, env.MEDIA, image);
            if (result) {
                if (cache && result.status === 200) ctx.waitUntil(cache.put(request, result.clone()).catch(() => {}));
                return result;
            }
        } catch (error) {
            console.warn('R2 media unavailable', error.message);
        }
        return fetch(request);
    }
};
