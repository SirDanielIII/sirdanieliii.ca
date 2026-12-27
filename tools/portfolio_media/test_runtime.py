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
        self.write(self.root / 'projects/Test/project.json', {})
        self.write_guide('blog/test', '<title>Example</title>')
        (self.root / 'SD_NAS.JPG').write_bytes(b'original')
        self.write(self.root / 'SD_NAS.json', {'filename': 'SD_NAS.JPG', 'title': 'Server'})
        for endpoint in ('list_photography', 'list_videography', 'list_short_films', 'server_photo',
                         'list_guides', 'list_projects'):
            with self.subTest(endpoint=endpoint):
                status, headers, body = self.get(endpoint, method='HEAD')
                self.assertEqual(status, 200)
                self.assertEqual(body, b'')
                self.assertEqual(headers['Cache-Control'], 'public, no-cache')
                self.assertEqual(self.get(endpoint, headers={'If-None-Match': headers['ETag']})[0], 304)
                self.assertEqual(self.get(endpoint, method='POST')[0], 405)
                if endpoint in ('list_guides', 'list_projects'):
                    self.assertEqual(self.get(endpoint, suffix='?v=1')[0], 200)
                else:
                    self.assertEqual(self.get(endpoint, suffix='?path=../../outside')[0], 400)

    def test_project_defaults_nested_actions_and_live_discovery(self):
        projects = self.root / 'projects'
        metadata = projects / 'Some_Project/project.json'
        self.write(metadata, {
            'lastUpdated': '2026-01-01', 'tags': [' Demo ', '', 'Demo', False, '0'],
            'actions': {'github': ' new ', 'download': ' game.zip ', 'visit': 'https://example.org'},
            'colors': {'light': {'title': 'custom'}},
            'window': {'embed': ' embed/index.html ', 'note': ' ', 'extra': 'ignored'},
        })
        (metadata.parent / 'icon.png').touch()
        self.write(projects / 'Another/project.json', {
            'window': {}, 'lastUpdated': '2026-01-01', 'download': 'old.zip', 'github': 'old', 'link': 'old',
        })
        self.write(projects / 'Newest/project.json', {'lastUpdated': '2026-02-01'})
        broken = projects / 'Broken/project.json'
        broken.parent.mkdir()
        broken.write_text('{broken', encoding='utf-8')
        status, headers, body = self.get('list_projects', suffix='?v=1')
        self.assertEqual(status, 200)
        self.assertEqual(headers['Cache-Control'], 'public, no-cache')
        entries = json.loads(body)
        self.assertEqual([item['title'] for item in entries], ['Newest', 'Another', 'Some Project'])
        self.assertEqual(entries[1]['actions'], {})
        self.assertFalse({'download', 'github', 'link'} & entries[1].keys())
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
        status, _, changed = self.get('list_projects', headers={'If-None-Match': headers['ETag']})
        self.assertEqual(status, 200)
        self.assertEqual(len(json.loads(changed)), 2)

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
        self.assertEqual(entries['blog']['title'], 'Article title')
        self.assertEqual(entries['blog']['description'], 'Introduce the article here.')
        self.assertEqual(entries['recipes']['title'], 'Recipe name')
        self.assertEqual(entries['recipes']['description'], 'A sentence or two about this recipe.')
        for entry in entries.values():
            self.assertNotIn('tags', entry)
        self.assertEqual(entries['blog']['chapters'], entries['documentation']['chapters'])
        for category, ids, numbers in [
            ('blog', ['background', 'details'], [1, 2]),
            ('recipes', ['ingredients', 'step-1', 'step-2'], [None, 1, 2]),
        ]:
            chapters = entries[category]['chapters']
            self.assertEqual([chapter['id'] for chapter in chapters], ids)
            self.assertEqual([chapter['number'] for chapter in chapters], numbers)
            self.assertIsNone(entries[category]['cover'])
            self.assertNotIn('photos', entries[category])
            self.assertEqual(json.loads(self.get('list_guides', suffix=f'?photos={category}/example')[2]), [])

    def test_uploaded_guide_drives_live_catalogue_and_link_preview(self):
        header = """<main><header><div><h1>Sweet &amp; <em>Sour</em></h1>
            <p class="subtitle">糖醋排骨</p><p class="details">Try
            <a href="recipe.html">"these" ribs</a> &amp; rice.</p></div></header></main>"""
        source = '<head><script src="/guides/_shared/guide.js"></script></head>' + header
        self.write_guide('recipes/dinner/ribs', source)
        guide, = json.loads(self.get('list_guides')[2])
        self.assertEqual(guide['title'], 'Sweet & Sour')
        self.assertEqual(guide['description'], 'Try "these" ribs & rice.')
        suffix = '?path=recipes/dinner/ribs'
        status, headers, body = self.get('guides/render', suffix=suffix, headers={'Host': 'example.invalid'})
        self.assertEqual(status, 200)
        self.assertEqual(headers.get_content_type(), 'text/html')
        page = body.decode()
        self.assertEqual(page.count('<title>'), 1)
        self.assertIn('<title>Sir Daniel III</title>', page)
        self.assertLess(page.index('<title>'), page.index('<script'))
        self.assertEqual(page.count('name="description"'), 1)
        self.assertIn('property="og:title" content="Sweet &amp; Sour"', page)
        self.assertIn('property="og:description" content="Try &quot;these&quot; ribs &amp; rice."', page)
        self.assertIn('name="twitter:title" content="Sweet &amp; Sour"', page)
        url = 'https://sirdanieliii.ca/guides/recipes/dinner/ribs/'
        self.assertIn(f'property="og:url" content="{url}"', page)
        self.assertIn(f'rel="canonical" href="{url}"', page)
        self.assertNotIn('example.invalid', page)
        file = self.root / 'guides/recipes/dinner/ribs/index.html'
        self.assertEqual(body.split(b'</head>')[1], file.read_bytes().split(b'</head>')[1])
        self.assertEqual(file.read_text(encoding='utf-8'), source)
        etag = self.get('list_guides')[1]['ETag']
        self.write_guide('recipes/dinner/ribs', source.replace('Sweet', '爸爸'))
        status, _, changed = self.get('list_guides', headers={'If-None-Match': etag})
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(changed)[0]['title'], '爸爸 & Sour')
        self.assertIn('property="og:title" content="爸爸 &amp; Sour"', self.get('guides/render', suffix=suffix)[2].decode())

    def test_guide_renderer_only_serves_published_indexes(self):
        self.write_guide('recipes/ribs', '<head></head><main><header><h1>Recipe</h1></header></main>')
        self.write_guide('recipes/_private', '<title>Private</title>')
        for path in ('', 'recipes', 'recipes/missing', 'recipes/_private', 'recipes/ribs/index.html',
                     'recipes/../recipes/ribs', 'recipes/%2e%2e/recipes/ribs', 'recipes%5Cribs'):
            with self.subTest(path=path):
                self.assertEqual(self.get('guides/render', suffix='?path=' + path)[0], 404)
                self.assertEqual(self.get('list_guides', suffix='?photos=' + path)[0], 404)

    def test_guide_preview_uses_local_images_only(self):
        html = """<head></head><main><header><h1>Notes</h1>
            <a class="photo" href="missing.jpg"><img src="{}" alt="A photo"></a></header></main>"""
        for path in ('../other.jpg', 'https://example.invalid/other.jpg', '//example.invalid/other.jpg', 'missing.jpg'):
            self.write_guide('blog/notes', html.format(path))
            page = self.get('guides/render', suffix='?path=blog/notes')[2].decode()
            self.assertNotIn('property="og:image"', page)
            self.assertIn('name="twitter:card" content="summary"', page)
        (self.root / 'guides/blog/notes/local photo.jpg').write_bytes(b'photo')
        self.write_guide('blog/notes', html.format('local photo.jpg'))
        page = self.get('guides/render', suffix='?path=blog/notes')[2].decode()
        self.assertIn('property="og:image" content="https://sirdanieliii.ca/guides/blog/notes/local%20photo.jpg"', page)
        shutil.copy(PROJECT / 'public/profile.webp', self.root)
        self.write_guide('blog/notes', '<head></head><main><header><h1>Notes</h1></header></main>')
        page = self.get('guides/render', suffix='?path=blog/notes')[2].decode()
        self.assertIn('property="og:image" content="https://sirdanieliii.ca/profile.webp"', page)
        self.assertIn('name="twitter:image" content="https://sirdanieliii.ca/profile.webp"', page)
        self.assertIn('name="twitter:card" content="summary"', page)

    def test_guide_discovery_alphabetical_titles_and_chapters(self):
        self.write_guide('recipes/pork', """
            <head><title>Pork</title><meta name="guide-order" content="1.5"></head>
            <div class="guide-layout"><main><div class="recipe"><h2 id="skip">Ingredients</h2>
            <article><section id="prep"><h2>Prepare</h2></section><h2 id="cook">Cook</h2></article>
            </div></main></div>""")
        self.write_guide('recipes/pork/extras', """
            <script src="custom.js"></script>
            <div class="guide-layout"><main><h2 id="skip">Extra</h2></main></div>""")
        self.write_guide('recipes/_drafts/secret', '<title>Unlisted</title>')
        self.write_guide('2025/12', '<title>December</title><meta name="description" content="Legacy">')
        status, headers, body = self.get('list_guides', suffix='?v=1')
        self.assertEqual(status, 200)
        self.assertEqual(headers['Cache-Control'], 'public, no-cache')
        entries = json.loads(body)
        self.assertEqual([item['title'] for item in entries], ['December', 'Extras', 'Pork'])
        for item in entries:
            self.assertNotIn('order', item)
            self.assertNotIn('photos', item)
        self.assertEqual(entries[2]['chapters'], [
            {'id': 'prep', 'title': 'Prepare', 'number': 1},
            {'id': 'cook', 'title': 'Cook', 'number': 2},
        ])
        self.assertEqual(entries[0]['category'], '2025')
        self.assertEqual(entries[0]['description'], 'Legacy')
        self.assertEqual(entries[1]['url'], '/guides/recipes/pork/extras/')
        self.assertEqual(entries[1]['chapters'], [])

    def test_active_guide_photos_are_independent_of_the_listing_and_other_guides(self):
        folder = self.root / 'guides/documentation/lab/photos'
        (folder / 'previews').mkdir(parents=True)
        for name in ('fan', 'server'):
            (folder / f'{name}.jpg').write_bytes(b'original')
            (folder / f'previews/preview-{name}.webp').write_bytes(b'preview')
            self.write(folder / f'{name}.json', {
                'filename': f'{name}.jpg', 'preview_filename': f'previews/preview-{name}.webp',
                'title': name.title(), 'metadata': {'image': {'width': 200, 'height': 100}},
            })
        self.write_guide('documentation/lab', """
            <main><header><h1>Lab</h1><a class="photo" href="./photos/server.jpg">Server</a></header>
            <a class="photo" href="photos/fan.jpg">Fan</a></main>""")
        self.write_guide('blog/text', '<main><header><h1>Text</h1></header></main>')
        _, listing, body = self.get('list_guides')
        guide = json.loads(body)[0]
        self.assertNotIn(b'fan.jpg', body)
        self.assertNotIn('photos', guide)
        suffix = '?photos=documentation%2Flab'
        _, headers, records = self.get('list_guides', suffix=suffix)
        photos = json.loads(records)
        self.assertEqual([p['title'] for p in photos], ['Server', 'Fan'])
        self.assertEqual(guide['cover'], photos[0]['preview_src'])
        self.assertTrue(guide['cover'].startswith('/guides/documentation/lab/photos/previews/preview-server.webp?v='))
        self.assertEqual(photos[0]['width'], 200)
        self.assertEqual(json.loads(self.get('list_guides', suffix='?photos=blog/text')[2]), [])
        previous = {'If-None-Match': headers['ETag']}
        self.assertEqual(self.get('list_guides', suffix=suffix, headers=previous)[0], 304)
        self.write(folder / 'fan.json', {'filename': 'fan.jpg', 'title': 'New fan'})
        status, _, changed = self.get('list_guides', suffix=suffix, headers=previous)
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(changed)[1]['title'], 'New fan')
        self.assertEqual(self.get('list_guides', headers={'If-None-Match': listing['ETag']})[0], 304)
        (folder / 'fan.json').write_text('{incomplete', encoding='utf-8')
        self.assertEqual(json.loads(self.get('list_guides', suffix=suffix)[2]), photos[:1])
        (folder / 'previews/preview-server.webp').unlink()
        guide = json.loads(self.get('list_guides')[2])[0]
        self.assertEqual(guide['cover'], photos[0]['src'])

    def test_header_photo_is_the_cover_and_only_appears_once(self):
        folder = self.root / 'guides/recipes/ribs'
        self.write_guide('recipes/ribs', """
            <head></head><main><header><h1>Recipe</h1><a class="photo" href="photos/ribs.jpg"><img src="photos/previews/preview-ribs.webp"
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
        photo, = json.loads(self.get('list_guides', suffix='?photos=recipes/ribs')[2])
        self.assertEqual(photo['alt'], 'Ribs')
        self.assertEqual(guide['cover'], photo['preview_src'])
        self.assertIn('/photos/previews/preview-ribs.webp', guide['cover'])
        page = self.get('guides/render', suffix='?path=recipes/ribs')[2].decode()
        image = 'https://sirdanieliii.ca' + guide['cover']
        self.assertIn(f'property="og:image" content="{image}"', page)
        self.assertIn('property="og:image:alt" content="Ribs"', page)
        self.assertIn(f'name="twitter:image" content="{image}"', page)
        self.assertIn('name="twitter:card" content="summary_large_image"', page)

    def test_guide_thumbnail_and_crop_only_override_the_listing(self):
        folder = self.root / 'guides/recipes/ribs'
        folder.mkdir(parents=True)
        (folder / 'dish.jpg').write_bytes(b'dish')
        (folder / 'close-up.webp').write_bytes(b'close-up')
        self.write_guide('recipes/ribs', """
            <head><meta name="guide-thumbnail" content="close-up.webp">
            <meta name="guide-cover-position" content="50% 25%"></head>
            <main><header><h1>Dish</h1><a class="photo" href="dish.jpg">Dish</a></header></main>""")
        guide, = json.loads(self.get('list_guides')[2])
        self.assertEqual(guide['cover'], '/guides/recipes/ribs/close-up.webp')
        self.assertEqual(guide['coverPosition'], '50% 25%')
        page = self.get('guides/render', suffix='?path=recipes/ribs')[2].decode()
        self.assertIn('property="og:image" content="https://sirdanieliii.ca/guides/recipes/ribs/dish.jpg"', page)
        (folder / 'close-up.webp').unlink()
        guide, = json.loads(self.get('list_guides')[2])
        self.assertEqual(guide['cover'], '/guides/recipes/ribs/dish.jpg')
        self.write_guide('recipes/ribs', '<meta name="guide-cover-position" content="101% -10%">')
        guide, = json.loads(self.get('list_guides')[2])
        self.assertIsNone(guide['cover'])
        self.assertEqual(guide['coverPosition'], '50% 50%')

    def test_guide_covers_come_only_from_local_header_images(self):
        for stem in ('SD_NAS', 'other'):
            (self.root / f'{stem}.JPG').write_bytes(b'original')
            (self.root / f'preview-{stem}.webp').write_bytes(b'preview')
            self.write(self.root / f'{stem}.json', {
                'filename': f'{stem}.JPG', 'preview_filename': f'preview-{stem}.webp',
                'title': stem, 'metadata': {},
            })
        self.write_guide('documentation/sd-nas', """
            <head><title>NAS</title><meta name="guide-cover" content="old.jpg"></head>
            <main><header><h1>NAS</h1><a class="photo" href="/SD_NAS.JPG">Server</a></header>
            <a class="photo" href="/other.JPG">Other</a></main>""")
        (self.root / 'guides/documentation/sd-nas/old.jpg').write_bytes(b'old')
        guide, = json.loads(self.get('list_guides')[2])
        self.assertIsNone(guide['cover'])
        self.assertEqual(json.loads(self.get('list_guides', suffix='?photos=documentation/sd-nas')[2]), [])
        self.assertTrue(json.loads(self.get('server_photo')[2])['preview_src'].startswith('/preview-SD_NAS.webp?v='))

    def test_partial_guide_uploads_recover_without_rebuilding(self):
        self.write_guide('notes/keep', '<title>Keep</title>')
        start = '<head><script src="/guides/_shared/guide.js"></script></head><main><header><h1>Added</h1>'
        for source in ('', start):
            self.write_guide('notes/new', source)
            self.assertEqual([g['title'] for g in json.loads(self.get('list_guides')[2])], ['Keep'])
            self.assertEqual(self.get('guides/render', suffix='?path=notes/new')[0], 404)
        self.write_guide('notes/new', start + '</header></main>')
        self.assertEqual([g['title'] for g in json.loads(self.get('list_guides')[2])], ['Added', 'Keep'])
        self.assertEqual(self.get('guides/render', suffix='?path=notes/new')[0], 200)


if __name__ == '__main__':
    unittest.main()
