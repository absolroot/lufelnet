"""Publish byte-identical public images to R2 and verify them before reducing Pages output."""

import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import os
from pathlib import Path
import subprocess
import time
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[2]
BUCKET = 'lufelnet-pages-media'
ACCOUNT = 'a0cdf7a5259c07c3848a8dc658a94e6b'
PUBLIC = 'https://lufel.net'
GALLERY = 'assets/img/gallery/'
GUIDES = 'apps/guides/data/assets/'
FORMATS = {'.avif', '.gif', '.jpeg', '.jpg', '.png', '.webp'}
PAGES_LIMIT = 1_000_000_000
SOURCE_IMAGE_DIRS = ('assets/img/character-detail/png/', 'assets/img/persona/png/', 'assets/img/character-cards/png/')


def selected(route):
    parts = route.split('/')
    if any(not part or part.startswith('.') or '\\' in part for part in parts):
        return False
    if Path(route).suffix.lower() not in FORMATS:
        return False
    if route.startswith(GUIDES):
        return True
    if route.startswith(GALLERY):
        tail = route[len(GALLERY):]
        return '/' not in tail or tail.startswith('allout/')
    return False


def route_digest(path):
    with path.open('rb') as stream:
        digest = hashlib.file_digest(stream, lambda: hashlib.md5(usedforsecurity=False)).hexdigest()
    return digest, path.stat().st_size


def request(url, *, headers=None, data=None, method='GET'):
    for attempt in range(4):
        try:
            with urlopen(Request(url, data=data, method=method, headers=headers or {}), timeout=60) as res:
                return res.status, {name.lower(): value for name, value in res.headers.items()}, res.read()
        except HTTPError as exc:
            if exc.code not in {429, 500, 502, 503, 504} or attempt == 3:
                raise
        except URLError:
            if attempt == 3:
                raise
        time.sleep(2 ** attempt)


def candidate_sources():
    tracked = subprocess.check_output(
        ['git', 'ls-files', '-z', '--', GALLERY, GUIDES], cwd=ROOT
    ).decode('utf-8').split('\0')
    return [(route, ROOT / route) for route in tracked if selected(route)]


def publish():
    token = os.environ.get('CLOUDFLARE_API_TOKEN')
    if not token:
        npx = 'npx.cmd' if os.name == 'nt' else 'npx'
        credential = subprocess.run(
            [npx, '--offline', 'wrangler@4.145.0', 'auth', 'token', '--json'],
            check=True, capture_output=True, text=True, timeout=60
        )
        token = json.loads(credential.stdout)['token']
    endpoint = f'https://api.cloudflare.com/client/v4/accounts/{ACCOUNT}/r2/buckets/{BUCKET}/objects'
    headers = {'Authorization': f'Bearer {token}'}

    def cloudflare(url, **options):
        request_headers = {**headers, 'Content-Type': 'application/octet-stream'} if 'data' in options else headers
        _, _, body = request(url, headers=request_headers, **options)
        doc = json.loads(body)
        if not doc.get('success'):
            raise RuntimeError('Cloudflare rejected the R2 request')
        return doc

    inventory = {}
    params = {'limit': 1000}
    while True:
        doc = cloudflare(endpoint + '?' + urlencode(params))
        inventory.update((row['key'], row) for row in doc['result'])
        cursor = doc.get('result_info', {}).get('cursor')
        if not cursor:
            break
        if params.get('cursor') == cursor:
            raise RuntimeError('Cloudflare R2 pagination did not advance')
        params['cursor'] = cursor

    def sync(item):
        route, path = item
        digest, size = route_digest(path)

        def matches(row):
            return int(row.get('size', -1)) == size and str(row.get('etag', '')).strip('"') == digest

        if matches(inventory.get(route, {})):
            return 0
        new = cloudflare(endpoint + '/' + quote(route), data=path.read_bytes(), method='PUT')['result']
        if not matches(new):
            raise RuntimeError(f'R2 did not confirm {route}: expected {size} bytes, returned {new.get("size")}')
        return size

    sources = candidate_sources()
    if not sources:
        raise RuntimeError('No tracked public images found')
    with ThreadPoolExecutor(max_workers=6) as pool:
        sizes = list(pool.map(sync, sources))
    print(f'R2 verified {len(sources):,} files, uploaded {sum(size > 0 for size in sizes):,} files ({sum(sizes):,} bytes)')


def prepare(site, check_only):
    if not (site / 'index.html').is_file() or not (site / 'CNAME').is_file():
        raise RuntimeError('Expected a complete Jekyll deployment output')
    files = [path for path in site.rglob('*') if path.is_file()]
    candidates = [(path.relative_to(site).as_posix(), path) for path in files]
    if check_only:
        files = [path for route, path in candidates if not route.startswith(SOURCE_IMAGE_DIRS)]
    candidates = [(route, path) for route, path in candidates if selected(route)]

    def verified(item):
        route, path = item
        if path.is_symlink():
            raise RuntimeError(f'Refusing to offload a symlink: {route}')
        digest, size = route_digest(path)
        url = PUBLIC + '/' + quote(route) + '?pages_media_verify=1'
        completed = subprocess.run(
            ['curl', '--silent', '--show-error', '--head', '--output', os.devnull,
             '--max-time', '15', '--retry', '3', '--retry-max-time', '45',
             '--write-out', '{"status":%{http_code},"headers":%{header_json}}', url],
            check=True, capture_output=True, text=True, encoding='utf-8'
        )
        response = json.loads(completed.stdout)
        if response['status'] == 404:
            return None
        if response['status'] != 200:
            raise RuntimeError(f'Production verification returned HTTP {response["status"]} for {route}')
        headers = response['headers']
        if headers.get('x-lufelnet-media') != ['r2']:
            return None
        if headers.get('content-length') != [str(size)] or headers.get('etag') != [f'"{digest}"']:
            raise RuntimeError(f'R2 file differs from the build: {route}. Publish the new image first.')
        return path, size

    with ThreadPoolExecutor(max_workers=12) as pool:
        matches = [item for item in pool.map(verified, candidates) if item is not None]
    old = sum(path.stat().st_size for path in files)
    freed = sum(size for _, size in matches)
    if old - freed >= PAGES_LIMIT:
        raise RuntimeError(f'Pages output would be {old - freed:,} bytes. Limit: {PAGES_LIMIT:,} bytes.')
    if not check_only:
        for path, _ in matches:
            path.unlink()
    print(f'Pages: {old:,} -> {old - freed:,} bytes. R2 confirmed {len(matches):,}/{len(candidates):,} images.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    commands.add_parser('publish')
    output = commands.add_parser('prepare')
    output.add_argument('site', type=Path)
    output.add_argument('--check-only', action='store_true')
    args = parser.parse_args()
    if args.command == 'publish':
        publish()
    else:
        site = args.site.resolve()
        if not site.is_relative_to(ROOT / '_site'):
            raise RuntimeError('The output must be inside this checkout’s _site directory')
        prepare(site, args.check_only)


if __name__ == '__main__':
    main()
