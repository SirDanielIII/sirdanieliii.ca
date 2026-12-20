"""Preview discovery excludes thumbnails and supports flattened film folders."""
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from PIL import Image
import previews
from previews import references


class PreviewReferencesTests(unittest.TestCase):
    def test_thumbnail_is_skipped_but_gallery_artwork_and_logos_are_kept(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary).resolve()
            stills = root / 'film'
            stills.mkdir()
            (stills / 'still.png').touch()
            (stills / 'notes.txt').touch()
            source = {
                'logo': 'logo.png',
                'films': [{
                    'thumbnail': 'thumbnail.png',
                    'posters': ['poster.png'],
                    'screenshotsDirectory': 'film',
                }],
            }
            self.assertEqual(list(references(source, root)), ['logo.png', 'poster.png', 'film/still.png'])

    def test_image_used_as_thumbnail_and_poster_still_gets_a_gallery_preview(self):
        source = {'thumbnail': 'shared.png', 'posters': ['shared.png'], 'screenshots': ['still.png']}
        self.assertEqual(list(references(source, Path.cwd())), ['shared.png', 'still.png'])


class PreviewGenerationTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        root = Path(temporary.name).resolve()
        self.video = root / 'public/portfolio/video'
        self.video.mkdir(parents=True)
        (self.video / 'videography.json').write_text('{"logo":"art/logo.png"}')
        films = self.video.parent / 'short_film'
        films.mkdir()
        (films / 'short-films.json').write_text('{}')
        source = self.video / 'art/logo.png'
        source.parent.mkdir()
        Image.new('RGB', (2000, 1000), 'red').save(source)
        self.output = self.video / 'previews/art/preview-logo.png.webp'
        root_patch = patch.object(previews, 'ROOT', root)
        root_patch.start()
        self.addCleanup(root_patch.stop)

    def test_nested_previews_preserve_aspect_ratio_and_are_reused(self):
        previews.main()
        with Image.open(self.output) as preview:
            self.assertEqual((preview.format, preview.size), ('WEBP', (1600, 800)))
        with patch.object(Image, 'open', side_effect=AssertionError('unnecessary regeneration')):
            previews.main()

    def test_failed_write_preserves_previous_preview_and_unrelated_files(self):
        self.output.parent.mkdir(parents=True)
        self.output.write_bytes(b'previous')
        unrelated = self.output.with_suffix('.tmp')
        unrelated.write_bytes(b'unrelated')

        def fail(path, **kwargs):
            Path(path).write_bytes(b'incomplete')
            raise OSError('write failed')

        with patch('sys.argv', ['previews.py', '--force']), patch.object(Image.Image, 'save', side_effect=fail):
            with self.assertRaisesRegex(OSError, 'write failed'):
                previews.main()
        self.assertEqual(self.output.read_bytes(), b'previous')
        self.assertEqual(unrelated.read_bytes(), b'unrelated')
        self.assertCountEqual(self.output.parent.iterdir(), [self.output, unrelated])


if __name__ == '__main__':
    unittest.main()
