import assert from 'node:assert/strict';
import test from 'node:test';
import worker, { imagePath } from './worker.mjs';

const route = '/apps/guides/data/assets/Ailment-Acc/ailment%20acc.gif';
const bytes = new Uint8Array([11, 22, 33, 44]);
const metadata = { size: bytes.length, httpEtag: '"etag"', uploaded: new Date('2026-12-04T00:00:00Z') };
const env = {
    MEDIA: {
        head: async () => metadata,
        get: async (_, { range } = {}) => ({
            ...metadata,
            body: range ? bytes.slice(range.offset, range.offset + range.length) : bytes
        })
    }
};

test('routes only selected public image paths with their original Unicode and spaces', () => {
    assert.equal(imagePath(route).path, 'apps/guides/data/assets/Ailment-Acc/ailment acc.gif');
    assert.equal(imagePath('/assets/img/gallery/allout/%ED%95%9C%EA%B8%80.PNG').type, 'image/png');
    for (const url of ['/assets/img/gallery/thumbs/one.webp', '/assets/img/gallery/%2e%2e/one.png',
        '/assets/img/gallery/raw%2fimage.png', '/assets/img/gallery/folder/image.png', '/index.html']) {
        assert.equal(imagePath(url), null);
    }
});

test('serves the original bytes and reports a verifiable ETag and size for HEAD', async () => {
    const url = `https://lufel.net${route}?pages_media_verify=1`;
    const result = await worker.fetch(new Request(url), env);
    assert.deepEqual(new Uint8Array(await result.arrayBuffer()), bytes);
    assert.equal(result.headers.get('Content-Type'), 'image/gif');
    const head = await worker.fetch(new Request(url, { method: 'HEAD' }), env);
    assert.equal(head.headers.get('X-LufelNet-Media'), 'r2');
    assert.equal(head.headers.get('ETag'), metadata.httpEtag);
    assert.equal(head.headers.get('Content-Length'), String(bytes.length));
    assert.equal(head.headers.get('Cache-Control'), 'no-store');
    assert.equal(await head.text(), '');
});

test('supports conditional requests and byte ranges', async () => {
    const url = `https://lufel.net${route}`;
    const request = headers => worker.fetch(new Request(url, { headers }), env);
    const cached = await request({ 'If-None-Match': 'W/"etag"' });
    assert.equal(cached.status, 304);
    const range = await request({ Range: 'bytes=1-2' });
    assert.equal(range.status, 206);
    assert.equal(range.headers.get('Content-Range'), 'bytes 1-2/4');
    assert.deepEqual(new Uint8Array(await range.arrayBuffer()), bytes.slice(1, 3));
    assert.equal((await request({ Range: 'bytes=9-' })).status, 416);
    assert.equal((await request({ Range: 'bytes=1-2', 'If-Range': '"old"' })).status, 200);
});
