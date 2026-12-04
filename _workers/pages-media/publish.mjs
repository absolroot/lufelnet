import { budget } from './budget.mjs';

const ISSUER = 'https://token.actions.githubusercontent.com';
export const AUDIENCE = 'https://lufel.net/__pages_media_release';
const REPOSITORY = 'absolroot/lufelnet';
const REPOSITORY_ID = '936766278';
const WORKFLOW = REPOSITORY + '/.github/workflows/jekyll.yml@refs/heads/main';
const MAX_BYTES = 32 * 1024 * 1024;
let keys;

function decode(value) {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
    return Uint8Array.from(atob(base64), byte => byte.charCodeAt(0));
}

export function trustedClaims(claims, now = Math.floor(Date.now() / 1000)) {
    return claims.iss === ISSUER && claims.aud === AUDIENCE &&
        claims.repository === REPOSITORY && claims.repository_id === REPOSITORY_ID &&
        claims.ref === 'refs/heads/main' && claims.workflow_ref === WORKFLOW &&
        claims.event_name === 'push' && Number.isInteger(claims.exp) && Number.isInteger(claims.iat) &&
        claims.exp > now && claims.iat <= now + 30 && claims.exp - claims.iat <= 600 &&
        (claims.nbf === undefined || (Number.isInteger(claims.nbf) && claims.nbf <= now + 30));
}

export async function authenticated(request, jwks = loadKeys) {
    const token = request.headers.get('Authorization')?.match(/^Bearer ([\w.-]+)$/)?.[1];
    if (!token || token.length > 12000) return false;
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    try {
        const [head, body, signature] = parts;
        const header = JSON.parse(new TextDecoder().decode(decode(head)));
        if (header.alg !== 'RS256' || typeof header.kid !== 'string') return false;
        const claims = JSON.parse(new TextDecoder().decode(decode(body)));
        if (!trustedClaims(claims)) return false;
        const jwk = await jwks(header.kid);
        if (!jwk) return false;
        const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
        const key = await crypto.subtle.importKey('jwk', jwk, algorithm, false, ['verify']);
        return crypto.subtle.verify(algorithm.name, key, decode(signature), new TextEncoder().encode(head + '.' + body));
    } catch {
        return false;
    }
}

async function loadKeys(kid) {
    if (!keys || keys.expires < Date.now()) {
        const response = await fetch(ISSUER + '/.well-known/jwks');
        if (!response.ok) return null;
        keys = { expires: Date.now() + 300000, values: (await response.json()).keys };
    }
    return keys.values.find(value => value.kid === kid && value.kty === 'RSA');
}

export async function release(request, env, path, checkAuth = authenticated) {
    if (!await checkAuth(request)) return new Response(null, {
        status: 403, headers: { 'X-LufelNet-Release': 'denied', 'Cache-Control': 'no-store' }
    });
    if (request.method === 'GET' && path === 'status') return new Response(null, {
        status: 204, headers: { 'X-LufelNet-Release': 'ok', 'Cache-Control': 'no-store' }
    });
    if (request.method === 'GET' && path === 'inventory') {
        const result = [];
        let cursor;
        do {
            if (!(await budget(env, 'list')).allowed) return new Response(null, { status: 507 });
            const page = await env.MEDIA.list({ cursor, limit: 1000 });
            for (const item of page.objects) result.push([item.key, item.size, item.etag]);
            cursor = page.truncated ? page.cursor : undefined;
        } while (cursor);
        await budget(env, 'inventory', { bytes: result.reduce((sum, row) => sum + row[1], 0) });
        return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
    }
    if (request.method !== 'PUT' || !/^[a-f0-9]{64}$/.test(path)) return new Response(null, { status: 404 });
    const size = Number(request.headers.get('Content-Length'));
    if (!Number.isSafeInteger(size) || size < 1 || size > MAX_BYTES) return new Response(null, { status: 413 });
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength !== size) return new Response(null, { status: 400 });
    const checksum = await crypto.subtle.digest('SHA-256', bytes);
    const hash = Array.from(new Uint8Array(checksum), byte => byte.toString(16).padStart(2, '0')).join('');
    if (hash !== path) return new Response(null, { status: 422 });
    if (!(await budget(env, 'put', { key: path, size })).allowed) return new Response(null, { status: 507 });
    const result = await env.MEDIA.put('objects/' + path, bytes, { sha256: checksum });
    return Response.json({ key: result.key, size: result.size }, { headers: { 'Cache-Control': 'no-store' } });
}
