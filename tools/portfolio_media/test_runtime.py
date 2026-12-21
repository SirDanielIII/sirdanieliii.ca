"""HTTP regression checks for live catalogs, using only temporary content."""

import json
from pathlib import Path
import shutil
import socket
import subprocess
import tempfile
import time
import unittest
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

PROJECT = Path(__file__).resolve().parents[2]


class RuntimeTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix="portfolio-runtime-")
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        shutil.copytree(PROJECT / "public/scripts", self.root / "scripts")
        self.photo = self.root / "portfolio/photography/portraiture/sample.json"
        self.photo.parent.mkdir(parents=True)
        self.photo.with_suffix('.jpg').write_bytes(b'fixture: metadata comes from JSON')
        self.photo_data = {"filename": "sample.jpg", "title": "First title", "metadata": {}}
        self.write(self.photo, self.photo_data)
        self.video = self.root / 'portfolio/video/videography.json'
        self.films = self.root / 'portfolio/short_film/short-films.json'
        self.write(self.video, {"sections": []})
        self.write(self.films, {"featuredFilm": None, "collections": []})
        with socket.socket() as listener:
            listener.bind(('127.0.0.1', 0))
            port = listener.getsockname()[1]
        self.base = f'http://127.0.0.1:{port}/scripts/'
        process = subprocess.Popen(['php', '-S', f'127.0.0.1:{port}', '-t', str(self.root)],
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.addCleanup(lambda: (process.terminate(), process.wait(timeout=10)))
        for _ in range(50):
            try:
                self.get('list_photography')
                break
            except URLError:
                time.sleep(0.05)
        else:
            self.fail('PHP did not start')

    @staticmethod
    def write(path, data):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(data), encoding='utf-8')

    def get(self, endpoint, method='GET', headers=None, suffix=''):
        request = Request(self.base + endpoint + '.php' + suffix, method=method, headers=headers or {})
        try:
            response = urlopen(request, timeout=5)
        except HTTPError as error:
            response = error
        with response:
            return response.status, response.headers, response.read()

    def test_photo_edit_removal_and_recovery_are_live(self):
        status, headers, body = self.get('list_photography')
        self.assertEqual(status, 200)
        self.assertEqual(len(json.loads(body)['photos']), 1)
        self.assertEqual(self.get('list_photography', headers={'If-None-Match': headers['ETag']})[0], 304)
        self.write(self.photo, self.photo_data | {'title': 'Edited without rebuilding'})
        status, changed, body = self.get('list_photography', headers={'If-None-Match': headers['ETag']})
        self.assertEqual(status, 200)
        self.assertNotEqual(changed['ETag'], headers['ETag'])
        self.assertEqual(json.loads(body)['photos'][0]['title'], 'Edited without rebuilding')
        self.photo.unlink()
        self.assertEqual(json.loads(self.get('list_photography')[2])['photos'], [])
        self.assertTrue(self.photo.with_suffix('.jpg').exists())
        self.write(self.photo, self.photo_data)
        self.assertEqual(len(json.loads(self.get('list_photography')[2])['photos']), 1)

    def test_media_add_remove_and_independent_errors(self):
        section = {'slug': 'new-work', 'title': 'New work', 'kind': 'channel', 'items': [
            {'slug': 'new-video', 'title': 'New video'}
        ]}
        self.write(self.video, {'sections': [section]})
        self.assertEqual(json.loads(self.get('list_videography')[2])['sections'][0]['items'][0]['title'], 'New video')
        self.write(self.video, {'sections': []})
        self.assertEqual(json.loads(self.get('list_videography')[2])['sections'], [])
        film = {'slug': 'new-film', 'title': 'New film', 'year': 2026, 'type': 'Short Film'}
        self.write(self.films, {'featuredFilm': 'new-film', 'collections': [
            {'slug': 'films', 'title': 'Films', 'films': [film]}
        ]})
        self.assertEqual(json.loads(self.get('list_short_films')[2])['featuredFilm'], 'new-film')
        self.video.write_text('{invalid', encoding='utf-8')
        status, headers, body = self.get('list_videography')
        self.assertEqual(status, 503)
        self.assertEqual(headers['Cache-Control'], 'no-store')
        self.assertNotIn(str(self.root).encode(), body)
        self.assertEqual(self.get('list_short_films')[0], 200)
        self.write(self.video, {'sections': []})
        self.assertEqual(self.get('list_videography')[0], 200)

    def test_http_contract(self):
        for endpoint in ('list_photography', 'list_videography', 'list_short_films'):
            status, headers, body = self.get(endpoint, method='HEAD')
            self.assertEqual(status, 200)
            self.assertEqual(body, b'')
            self.assertEqual(headers['Cache-Control'], 'public, no-cache')
            self.assertEqual(self.get(endpoint, method='POST')[0], 405)
            self.assertEqual(self.get(endpoint, suffix='?path=../../outside')[0], 400)

    def test_project_defaults_legacy_actions_and_live_discovery(self):
        projects = self.root / 'projects'
        metadata = projects / 'Some_Project/project.json'
        self.write(metadata, {
            'lastUpdated': '2026-01-01', 'tags': [' Demo ', '', 'Demo', False, '0'],
            'download': ' game.zip ', 'github': 'old', 'link': 'https://example.org',
            'actions': {'github': ' new '}, 'colors': {'light': {'title': 'custom'}},
            'window': {'embed': ' embed/index.html ', 'note': ' ', 'extra': 'ignored'},
        })
        (metadata.parent / 'icon.png').touch()
        self.write(projects / 'Another/project.json', {'window': {}, 'lastUpdated': '2026-01-01'})
        self.write(projects / 'Newest/project.json', {'lastUpdated': '2026-02-01'})
        broken = projects / 'Broken/project.json'
        broken.parent.mkdir()
        broken.write_text('{broken', encoding='utf-8')
        status, headers, body = self.get('list_projects', suffix='?v=1')
        self.assertEqual(status, 200)
        self.assertEqual(headers['Cache-Control'], 'no-store')
        entries = json.loads(body)
        self.assertEqual([item['title'] for item in entries], ['Newest', 'Another', 'Some Project'])
        self.assertEqual(entries[1]['actions'], [])
        self.assertEqual(entries[1]['window'], {})
        self.assertIsNone(entries[1]['thumbnail'])
        project = entries[2]
        self.assertEqual(project['tags'], ['Demo', '0'])
        self.assertEqual(project['actions'], {'download': 'game.zip', 'github': 'new', 'visit': 'https://example.org'})
        self.assertNotIn('link', project)
        self.assertEqual(project['thumbnail'], 'icon.png')
        self.assertEqual(project['window'], {'embed': 'embed/index.html'})
        self.assertEqual(project['colors']['light']['title'], 'custom')
        self.assertEqual(project['colors']['dark'], entries[1]['colors']['dark'])
        metadata.unlink()
        self.assertEqual(len(json.loads(self.get('list_projects')[2])), 2)

    def test_bad_project_fields_do_not_break_the_catalog(self):
        projects = self.root / 'projects'
        self.write(projects / 'Valid/project.json', {})
        self.write(projects / 'Bad_Fields/project.json', {
            'title': None, 'description': [], 'version': {}, 'lastUpdated': [],
            'thumbnail': {}, 'colors': 'invalid',
        })
        self.write(projects / 'Partial/project.json', {
            'colors': {'light': {'title': [], 'description': 'custom'}, 'dark': None},
        })
        status, _, body = self.get('list_projects')
        self.assertEqual(status, 200)
        entries = {item['folder']: item for item in json.loads(body)}
        defaults = entries['Valid']['colors']
        bad = entries['Bad_Fields']
        self.assertEqual(bad['title'], 'Bad Fields')
        self.assertEqual(bad['description'], '')
        self.assertEqual(bad['version'], '')
        self.assertIsInstance(bad['lastUpdated'], str)
        self.assertIsNone(bad['thumbnail'])
        self.assertEqual(bad['colors'], defaults)
        partial = entries['Partial']['colors']
        self.assertEqual(partial['light'], defaults['light'] | {'description': 'custom'})
        self.assertEqual(partial['dark'], defaults['dark'])

    def test_project_numeric_and_null_display_values_keep_their_types(self):
        path = self.root / 'projects/Numeric/project.json'
        for value in (0, 1.5, None):
            self.write(path, {'version': value, 'lastUpdated': value, 'thumbnail': None})
            project = json.loads(self.get('list_projects')[2])[0]
            for key in ('version', 'lastUpdated'):
                self.assertIs(type(project[key]), type(value))
                self.assertEqual(project[key], value)
            self.assertIsNone(project['thumbnail'])

    def write_guide(self, path, html):
        page = self.root / 'guides' / path / 'index.html'
        page.parent.mkdir(parents=True, exist_ok=True)
        page.write_text(html, encoding='utf-8')

    def test_guide_templates_work_when_copied_into_a_category(self):
        templates = PROJECT / 'docs/guide-templates'
        for category, template in [('blog', 'article'), ('documentation', 'article'), ('recipes', 'recipe')]:
            source = templates / template / 'index.html'
            self.write_guide(f'{category}/example', source.read_text(encoding='utf-8'))

        entries = {item['category']: item for item in json.loads(self.get('list_guides')[2])}
        self.assertEqual(entries['blog']['chapters'], entries['documentation']['chapters'])
        for category, ids in [('blog', ['background', 'details']), ('recipes', ['step-1', 'step-2'])]:
            chapters = entries[category]['chapters']
            self.assertEqual([chapter['id'] for chapter in chapters], ids)
            self.assertEqual([chapter['number'] for chapter in chapters], [1, 2])
            self.assertIsNone(entries[category]['cover'])
            self.assertEqual(entries[category]['photos'], [])

    def test_guide_discovery_order_and_chapters(self):
        self.write_guide('recipes/pork', """
            <head><title>Pork</title><meta name="keywords" content="Dinner, Pork, Dinner">
            <meta name="guide-order" content="1.5"></head>
            <div class="guide-layout"><main><div class="recipe"><h2 id="skip">Ingredients</h2>
            <article><section id="prep"><h2>Prepare</h2></section><h2 id="cook">Cook</h2></article>
            </div></main></div>""")
        self.write_guide('recipes/pork/extras', """
            <script src="custom.js"></script>
            <div class="guide-layout"><main><h2 id="skip">Extra</h2></main></div>""")
        self.write_guide('recipes/_drafts/secret', '<title>Unlisted</title>')
        self.write_guide('2025/12', '<title>December</title>')
        status, headers, body = self.get('list_guides', suffix='?v=1')
        self.assertEqual(status, 200)
        self.assertEqual(headers['Cache-Control'], 'no-store')
        entries = json.loads(body)
        self.assertEqual([item['title'] for item in entries], ['Pork', 'December', 'Extras'])
        self.assertEqual(entries[0]['tags'], ['Dinner', 'Pork'])
        self.assertEqual(entries[0]['chapters'], [
            {'id': 'prep', 'title': 'Prepare', 'number': 1},
            {'id': 'cook', 'title': 'Cook', 'number': 2},
        ])
        self.assertEqual(entries[1]['category'], '2025')
        self.assertEqual(entries[2]['url'], '/guides/recipes/pork/extras/')
        self.assertEqual(entries[2]['chapters'], [])

    def test_guide_cover_uses_photo_catalogue_with_or_without_article_link(self):
        head = '<head><title>Lab</title><meta name="guide-cover" content="./photos/server.jpg"></head>'
        folder = self.root / 'guides/documentation/lab/photos'
        (folder / 'previews').mkdir(parents=True)
        for name in ('fan', 'server'):
            (folder / f'{name}.jpg').write_bytes(b'original')
            (folder / f'previews/preview-{name}.webp').write_bytes(b'preview')
            self.write(folder / f'{name}.json', {
                'filename': f'{name}.jpg', 'preview_filename': f'previews/preview-{name}.webp',
                'title': name.title(), 'metadata': {'image': {'width': 200, 'height': 100}},
            })
        for link in ('', '<a class="photo" href="photos/server.jpg">Server</a>'):
            self.write_guide('documentation/lab',
                             head + '<main><a class="photo" href="photos/fan.jpg">Fan</a>' + link + '</main>')
            guide, = json.loads(self.get('list_guides')[2])
            self.assertEqual([p['title'] for p in guide['photos']], ['Fan', 'Server'])
            cover = guide['photos'][1]
            self.assertEqual(guide['cover'], cover['preview_src'])
            self.assertTrue(guide['cover'].startswith('/guides/documentation/lab/photos/previews/preview-server.webp?v='))
            self.assertEqual(cover['width'], 200)
        (folder / 'previews/preview-server.webp').unlink()
        guide, = json.loads(self.get('list_guides')[2])
        self.assertEqual(guide['cover'], guide['photos'][1]['src'])

    def test_header_photo_is_the_cover_and_only_appears_once(self):
        folder = self.root / 'guides/recipes/ribs'
        self.write_guide('recipes/ribs', """
            <main><header><a class="photo" href="photos/ribs.jpg"><img src="photos/previews/preview-ribs.webp"
            width="480" height="320" alt="Ribs"></a></header>
            <article><a class="photo" href="photos/ribs.jpg">Ribs</a></article></main>""")
        photos = folder / 'photos'
        (photos / 'previews').mkdir(parents=True)
        (photos / 'ribs.jpg').write_bytes(b'original')
        (photos / 'previews/preview-ribs.webp').write_bytes(b'preview')
        self.write(photos / 'ribs.json', {
            'filename': 'ribs.jpg', 'preview_filename': 'previews/preview-ribs.webp',
            'title': 'Ribs', 'metadata': {},
        })
        guide, = json.loads(self.get('list_guides')[2])
        photo, = guide['photos']
        self.assertEqual(guide['cover'], photo['preview_src'])
        self.assertIn('/photos/previews/preview-ribs.webp', guide['cover'])

    def test_guide_thumbnail_and_crop_only_override_the_listing(self):
        folder = self.root / 'guides/recipes/ribs'
        folder.mkdir(parents=True)
        (folder / 'dish.jpg').write_bytes(b'dish')
        (folder / 'close-up.webp').write_bytes(b'close-up')
        self.write_guide('recipes/ribs', """
            <head><meta name="guide-cover" content="dish.jpg">
            <meta name="guide-thumbnail" content="close-up.webp">
            <meta name="guide-cover-position" content="50% 25%"></head>""")
        guide, = json.loads(self.get('list_guides')[2])
        self.assertEqual(guide['cover'], '/guides/recipes/ribs/close-up.webp')
        self.assertEqual(guide['coverPosition'], '50% 25%')
        (folder / 'close-up.webp').unlink()
        guide, = json.loads(self.get('list_guides')[2])
        self.assertEqual(guide['cover'], '/guides/recipes/ribs/dish.jpg')
        self.write_guide('recipes/ribs', '<meta name="guide-cover-position" content="101% -10%">')
        guide, = json.loads(self.get('list_guides')[2])
        self.assertIsNone(guide['cover'])
        self.assertEqual(guide['coverPosition'], '50% 50%')

    def test_server_guide_reuses_homepage_photo_but_cannot_read_arbitrary_root_files(self):
        for stem in ('SD_NAS', 'other'):
            (self.root / f'{stem}.JPG').write_bytes(b'original')
            (self.root / f'preview-{stem}.webp').write_bytes(b'preview')
            self.write(self.root / f'{stem}.json', {
                'filename': f'{stem}.JPG', 'preview_filename': f'preview-{stem}.webp',
                'title': stem, 'metadata': {},
            })
        self.write_guide('documentation/sd-nas', """
            <head><title>NAS</title><meta name="guide-cover" content="/SD_NAS.JPG"></head>
            <main><a class="photo" href="/SD_NAS.JPG">Server</a>
            <a class="photo" href="/other.JPG">Other</a></main>""")
        guide, = json.loads(self.get('list_guides')[2])
        photo, = guide['photos']
        self.assertEqual(photo['title'], 'SD_NAS')
        self.assertTrue(photo['src'].startswith('/SD_NAS.JPG?v='))
        self.assertTrue(guide['cover'].startswith('/preview-SD_NAS.webp?v='))
        self.assertEqual(guide['cover'], photo['preview_src'])

    def test_overflowing_guide_order_uses_the_default(self):
        self.write_guide('notes/draft', '<meta name="guide-order" content="1e999">')
        self.assertEqual(json.loads(self.get('list_guides')[2])[0]['order'], 100)


if __name__ == '__main__':
    unittest.main()
