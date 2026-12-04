"""Automatically publish byte-identical public assets before a Pages deployment."""

import argparse
import base64
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import threading
import time
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = 'https://lufel.net'
RELEASE = PUBLIC + '/__pages_media_release'
RAW = 'https://raw.githubusercontent.com/absolroot/lufelnet/'
GALLERY = 'assets/img/gallery/'
GUIDES = 'apps/guides/data/assets/'
MEDIA = 'assets/media/'
IMAGES = {'.avif', '.gif', '.jpeg', '.jpg', '.png', '.webp'}
EXTRA = {'.mp4', '.webm', '.mp3', '.ogg', '.m4a', '.wav', '.pdf', '.zip', '.bin', '.woff', '.woff2'}
PAGES_LIMIT = 1_000_000_000
UPLOAD_MAX = 32 * 1024 ** 2
SOURCE_DIRS = ('assets/img/character-detail/png/', 'assets/img/persona/png/', 'assets/img/character-cards/png/')


def selected(route):
    parts = route.split('/')
    if any(not part or part.startswith('.') or '\\' in part or any(ord(char) < 32 for char in part) for part in parts):
        return False
    suffix = Path(route).suffix.lower()
    if route.startswith(MEDIA):
        return suffix in (IMAGES | EXTRA)
    if suffix not in IMAGES:
        return False
    if route.startswith(GUIDES):
        return True
    if route.startswith(GALLERY):
        tail = route[len(GALLERY):]
        return '/' not in tail or tail.startswith('allout/')
    return False


def digests(path):
    sha = hashlib.sha256()
    md5 = hashlib.md5(usedforsecurity=False)
    with path.open('rb') as stream:
        while chunk := stream.read(1024 * 1024):
            sha.update(chunk)
            md5.update(chunk)
    return sha.hexdigest(), md5.hexdigest()


def request(url, *, headers=None, data=None, method='GET'):
    for attempt in range(4):
        try:
            with urlopen(Request(url, data=data, method=method, headers=headers or {}), timeout=90) as res:
                return res.read()
        except HTTPError as exc:
            if exc.code not in {429, 500, 502, 503, 504} or attempt == 3:
                raise
        except URLError:
            if attempt == 3:
                raise
        time.sleep(2 ** attempt)


class Publisher:
    """Short-lived OIDC tokens are scoped by the production Worker to main pushes."""
    def __init__(self):
        self.lock = threading.Lock()
        self.token = None
        self.expires = 0

    def headers(self):
        with self.lock:
            if time.monotonic() >= self.expires:
                endpoint = os.environ['ACTIONS_ID_TOKEN_REQUEST_URL']
                joiner = '&' if '?' in endpoint else '?'
                auth = os.environ['ACTIONS_ID_TOKEN_REQUEST_TOKEN']
                response = request(endpoint + joiner + 'audience=' + quote(RELEASE, safe=''),
                                   headers={'Authorization': 'Bearer ' + auth})
                self.token = json.loads(response)['value']
                payload = self.token.split('.')[1]
                claims = json.loads(base64.urlsafe_b64decode(payload + '=' * (-len(payload) % 4)))
                expected = {'iss': 'https://token.actions.githubusercontent.com', 'aud': RELEASE, 'event_name': 'push',
                            'repository_id': '936766278', 'repository': 'absolroot/lufelnet', 'ref': 'refs/heads/main',
                            'workflow_ref': 'absolroot/lufelnet/.github/workflows/jekyll.yml@refs/heads/main'}
                invalid = [name for name, value in expected.items() if claims.get(name) != value]
                if invalid:
                    raise RuntimeError('Unexpected GitHub OIDC claim(s): ' + ', '.join(invalid))
                self.expires = time.monotonic() + 210
            return {'Authorization': 'Bearer ' + self.token}

    def call(self, endpoint, source=None):
        # The ephemeral bearer stays in curl's stdin, never in arguments or output.
        headers = self.headers()
        config = ''.join('header = ' + json.dumps(f'{name}: {value}') + '\n' for name, value in headers.items())
        args = ['curl', '--silent', '--show-error', '--config', '-', '--max-time', '90',
                '--retry', '3', '--retry-max-time', '100',
                '--write-out', '\n%{http_code}\t%header{x-lufelnet-release}\t%header{cf-mitigated}']
        if source is not None:
            args += ['--request', 'PUT', '--header', 'Content-Type: application/octet-stream',
                     '--data-binary', '@' + str(source)]
        result = subprocess.run(args + [RELEASE + '/' + endpoint], input=config.encode('utf-8'),
                                capture_output=True, check=True)
        body, status_line = result.stdout.rsplit(b'\n', 1)
        status, release_marker, edge_marker = status_line.decode().split('\t')
        if status == '507':
            return None
        if status not in ('200', '204'):
            detail = 'OIDC denial' if release_marker == 'denied' else 'Cloudflare challenge' if edge_marker else 'edge response'
            raise RuntimeError(f'Media publish endpoint returned HTTP {status} ({detail})')
        return json.loads(body) if body else True

    def inventory(self):
        rows = self.call('inventory') or []
        return {row[0]: (int(row[1]), row[2]) for row in rows}

    def upload(self, sha, source, size):
        result = self.call(sha, source)
        if result is None:
            return None
        expected = 'objects/' + sha
        if result['key'] != expected or result['size'] != size:
            raise RuntimeError('R2 did not acknowledge the expected immutable object')
        return expected


def raw_available(commit, route, size):
    # The immutable commit guarantees the bytes; verify the public fallback answers before offloading.
    url = RAW + commit + '/' + quote(route)
    completed = subprocess.run(
        ['curl', '--silent', '--show-error', '--head', '--output', os.devnull, '--max-time', '20',
         '--retry', '2', '--write-out', '{"status":%{http_code},"headers":%{header_json}}', url],
        check=True, capture_output=True, text=True, encoding='utf-8'
    )
    response = json.loads(completed.stdout)
    length = response['headers'].get('content-length')
    return response['status'] == 200 and (not length or length == [str(size)])


def prepare(site, check_only=False, publisher=None, raw_check=raw_available):
    if not (site / 'index.html').is_file() or not (site / 'CNAME').is_file():
        raise RuntimeError('Expected a complete Jekyll deployment output')
    routes = [(path.relative_to(site).as_posix(), path) for path in site.rglob('*') if path.is_file()]
    if check_only:
        routes = [(route, path) for route, path in routes if not route.startswith(SOURCE_DIRS)]
    tracked = set(subprocess.check_output(
        ['git', 'ls-files', '-z', '--', GALLERY, GUIDES, MEDIA], cwd=ROOT
    ).decode('utf-8').split('\0'))
    commit = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
    if not re.fullmatch('[a-f0-9]{40}', commit):
        raise RuntimeError('Expected a full Git commit ID')
    if not check_only and os.environ.get('GITHUB_SHA') != commit:
        raise RuntimeError('Media release must use the exact GitHub Actions checkout')

    def candidate(item):
        route, built = item
        if not selected(route) or route not in tracked:
            return None
        original = ROOT / route
        if built.is_symlink() or original.is_symlink():
            raise RuntimeError(f'Refusing to offload a symlink: {route}')
        size = built.stat().st_size
        if not size or size != original.stat().st_size:
            return None
        sha, md5 = digests(built)
        if digests(original)[0] != sha:
            return None
        return route, built, size, sha, md5

    with ThreadPoolExecutor(max_workers=8) as pool:
        candidates = [row for row in pool.map(candidate, routes) if row]
    old = sum(path.stat().st_size for _, path in routes)
    if check_only:
        projected = old - sum(item[2] for item in candidates)
        print(f'Eligible media: {len(candidates):,} files. Projected Pages bytes: {projected:,} of {PAGES_LIMIT:,}.')
        if projected >= PAGES_LIMIT:
            raise RuntimeError('Projected Pages output is oversized even after offload')
        return

    inventory = publisher.inventory()
    # Reuse the existing media on migration and deduplicate even if identical files have different public names.
    legacy = {(size, etag): key for key, (size, etag) in inventory.items() if selected(key)}
    unique = {sha: (built, size, md5) for _, built, size, sha, md5 in candidates}

    def reuse_or_upload(item):
        sha, (built, size, md5) = item
        key = 'objects/' + sha
        if inventory.get(key, (0, ''))[0] == size:
            return sha, key, False
        match = legacy.get((size, md5))
        if match:
            return sha, match, False
        if size <= UPLOAD_MAX:
            uploaded = publisher.upload(sha, built, size)
            if uploaded:
                return sha, uploaded, True
        return sha, None, False

    with ThreadPoolExecutor(max_workers=6) as pool:
        storage = {sha: (key, uploaded) for sha, key, uploaded in pool.map(reuse_or_upload, unique.items())}

    def released(item):
        route, built, size, sha, _ = item
        key, _ = storage[sha]
        if not key and not raw_check(commit, route, size):
            return None
        return (route, built, size, sha, key)

    with ThreadPoolExecutor(max_workers=8) as pool:
        matches = [row for row in pool.map(released, candidates) if row]

    index = json.dumps({'version': 1, 'commit': commit, 'files': {
        route: [sha, size, key] for route, _, size, sha, key in matches
    }}, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    final = old - sum(size for _, _, size, _, _ in matches) + len(index)
    if final >= PAGES_LIMIT:
        raise RuntimeError(f'Pages output would be {final:,} bytes. Limit: {PAGES_LIMIT:,} bytes.')
    target = site / 'assets' / 'pages-media-index.json'
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(index)
    for _, path, _, _, _ in matches:
        path.unlink()
    print(f'Pages: {old:,} -> {final:,} bytes. {len(matches):,} offloaded, '
          f'{sum(uploaded for _, uploaded in storage.values()):,} new R2 objects, '
          f'{sum(key is None for _, _, _, _, key in matches):,} GitHub fallbacks.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('site', type=Path, nargs='?')
    parser.add_argument('--check-only', action='store_true')
    parser.add_argument('--probe', action='store_true')
    args = parser.parse_args()
    if args.probe:
        if not Publisher().call('status'):
            raise RuntimeError('Media release publisher is unavailable')
        print('Authenticated the production media publisher')
        return
    if args.site is None:
        parser.error('Specify a Jekyll build directory')
    site = args.site.resolve()
    if not site.is_relative_to(ROOT / '_site'):
        raise RuntimeError('The output must be inside this checkout’s _site directory')
    prepare(site, args.check_only, Publisher())


if __name__ == '__main__':
    main()
