import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { AUDIENCE, authenticated, release } from './publish.mjs';
import { entries, serveIndexed } from './indexed.mjs';
import { rangeFor } from './worker.mjs';

const releaseURL = 'https://lufel.net/__pages_media_release/';
const now = Math.floor(Date.now() / 1000);
const claims = {
    iss: 'https://token.actions.githubusercontent.com', aud: AUDIENCE, repository: 'absolroot/lufelnet',
    repository_id: '936766278', ref: 'refs/heads/main', event_name: 'push',
    workflow_ref: 'absolroot/lufelnet/.github/workflows/jekyll.yml@refs/heads/main', iat: now, exp: now + 300
};

test('OIDC requires a valid signature and the production push workflow identity', async () => {
    const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const key = publicKey.export({ format: 'jwk' });
    const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
    const request = (payload, badSignature = false) => {
        const header = encode({ alg: 'RS256', kid: 'test' });
        const body = encode(payload);
        const input = header + '.' + body;
        const signature = badSignature ? 'bad' : sign('RSA-SHA256', Buffer.from(input), privateKey).toString('base64url');
        return new Request(releaseURL + 'inventory', { headers: { Authorization: 'Bearer ' + input + '.' + signature } });
    };
    const jwks = async () => key;
    assert.equal(await authenticated(request(claims), jwks), true);
    assert.equal(await authenticated(request(claims, true), jwks), false);
    for (const patch of [{ event_name: 'pull_request' }, { repository_id: '99' }, { ref: 'refs/heads/branch' },
        { exp: now - 1 }, { aud: 'elsewhere' }, { workflow_ref: 'absolroot/lufelnet/other.yml@refs/heads/main' }]) {
        assert.equal(await authenticated(request({ ...claims, ...patch }), jwks), false);
    }
});

test('upload validates the checksum and stops before R2 if the budget is exhausted', async () => {
    const source = Buffer.from('same public image bytes');
    const sha = createHash('sha256').update(source).digest('hex');
    const request = () => new Request(releaseURL + sha, {
        method: 'PUT', headers: { 'Content-Length': String(source.length) }, body: source
    });
    let allowed = false;
    let writes = 0;
    const env = {
        BUDGET: { getByName: () => ({ fetch: async () => Response.json({ allowed }) }) },
        MEDIA: { put: async (key, bytes) => { writes++; return { key, size: bytes.byteLength }; } }
    };
    assert.equal((await release(request(), env, sha, async () => false)).status, 403);
    assert.equal((await release(request(), env, '1'.repeat(64), async () => true)).status, 422);
    assert.equal((await release(request(), env, sha, async () => true)).status, 507);
    assert.equal(writes, 0);
    allowed = true;
    const response = await release(request(), env, sha, async () => true);
    assert.deepEqual(await response.json(), { key: 'objects/' + sha, size: source.length });
    assert.equal(writes, 1);
});

test('indexed HEAD and conditional requests use the manifest without storage reads', async () => {
    const path = 'assets/img/gallery/a.png';
    const sha = '0'.repeat(64);
    const index = { commit: '1'.repeat(40), files: { [path]: [sha, 12, 'objects/' + sha] } };
    const entry = entries(index, path);
    const url = 'https://lufel.net/' + path;
    const head = await serveIndexed(new Request(url, { method: 'HEAD' }), {}, {}, path, 'image/png', entry, rangeFor);
    assert.equal(head.headers.get('Content-Length'), '12');
    assert.equal(head.headers.get('ETag'), '"' + sha + '"');
    const cached = await serveIndexed(new Request(url, { headers: { 'If-None-Match': '"' + sha + '"' } }),
        {}, {}, path, 'image/png', entry, rangeFor);
    assert.equal(cached.status, 304);
});
