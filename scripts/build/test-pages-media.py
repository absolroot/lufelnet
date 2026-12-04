"""Check fresh uploads, same-byte aliases, and the upload-budget fallback."""

import hashlib
from importlib.util import module_from_spec, spec_from_file_location
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

spec = spec_from_file_location('pages_media', Path(__file__).with_name('pages-media.py'))
media = module_from_spec(spec)
spec.loader.exec_module(media)


class TestRelease(unittest.TestCase):
    def test_build_reuses_legacy_bytes_uploads_once_and_falls_back_on_budget(self):
        class Publisher:
            def __init__(self):
                self.uploads = []

            def inventory(self):
                return {'assets/img/gallery/old.png': (3, hashlib.md5(b'old', usedforsecurity=False).hexdigest())}

            def upload(self, sha, source, size):
                body = source.read_bytes()
                self.uploads.append(body)
                return None if body == b'fallback' else 'objects/' + sha

        with TemporaryDirectory() as work:
            root = Path(work)
            site = root / '_site'
            site.mkdir()
            (site / 'index.html').write_text('<main>Test</main>', encoding='utf-8')
            (site / 'CNAME').write_text('lufel.net', encoding='utf-8')
            files = {'assets/img/gallery/old.png': b'old', 'assets/img/gallery/a.png': b'new',
                     'assets/media/alias.bin': b'new', 'assets/media/over.zip': b'fallback',
                     'assets/img/gallery/thumbs/a.png': b'thumb'}
            for route, body in files.items():
                for directory in [root, site]:
                    target = directory / route
                    target.parent.mkdir(parents=True, exist_ok=True)
                    target.write_bytes(body)
            options = {'cwd': root, 'check': True, 'stdout': subprocess.DEVNULL}
            subprocess.run(['git', 'init', '-q'], **options)
            subprocess.run(['git', 'add', '--', 'assets'], **options)
            subprocess.run(['git', '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.com',
                            'commit', '-qm', 'Fixture'], **options)
            sha = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=root, text=True).strip()
            publisher = Publisher()
            checked = []

            def check_raw(commit, route, size):
                self.assertEqual(commit, sha)
                self.assertEqual(size, len(files[route]))
                checked.append(route)
                return True

            with patch.object(media, 'ROOT', root), patch.dict(media.os.environ, GITHUB_SHA=sha):
                media.prepare(site, publisher=publisher, raw_check=check_raw)
            self.assertCountEqual(publisher.uploads, [b'new', b'fallback'])
            self.assertEqual(checked, ['assets/media/over.zip'])
            index = json.loads((site / 'assets/pages-media-index.json').read_text('utf-8'))
            self.assertEqual(index['files']['assets/img/gallery/a.png'], index['files']['assets/media/alias.bin'])
            self.assertEqual(index['files']['assets/img/gallery/old.png'][2], 'assets/img/gallery/old.png')
            self.assertIsNone(index['files']['assets/media/over.zip'][2])
            for route in index['files']:
                self.assertFalse((site / route).exists())
            self.assertTrue((site / 'assets/img/gallery/thumbs/a.png').is_file())


if __name__ == '__main__':
    unittest.main()
