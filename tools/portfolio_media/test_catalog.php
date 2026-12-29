<?php

declare(strict_types=1);

require_once __DIR__ . '/../../public/scripts/portfolio_media/catalog.php';

$root = dirname(__DIR__, 2);
$temporary = sys_get_temp_dir() . '/portfolio-media-tests-' . bin2hex(random_bytes(8));
mkdir($temporary);
mkdir("$temporary/public");
$videoSource = json_decode((string) file_get_contents("$root/public/portfolio/video/videography.json"), true, 64, JSON_THROW_ON_ERROR);
$filmSource = json_decode((string) file_get_contents("$root/public/portfolio/short_film/short-films.json"), true, 64, JSON_THROW_ON_ERROR);
$checks = 0;

function check(bool $condition, string $message): void
{
    global $checks;
    if (! $condition) throw new RuntimeException($message);
    $checks++;
}

function writeSource(array $videos, array $films): void
{
    global $temporary;
    file_put_contents("$temporary/public/portfolio/video/videography.json", json_encode($videos, JSON_THROW_ON_ERROR));
    file_put_contents("$temporary/public/portfolio/short_film/short-films.json", json_encode($films, JSON_THROW_ON_ERROR));
}

function imageFixture(string $path): void
{
    if (! is_dir(dirname($path))) mkdir(dirname($path), 0777, true);
    // getimagesize inspects actual image headers, without needing a pixels/EXIF dependency.
    file_put_contents($path, base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j5X0AAAAASUVORK5CYII='));
}

function assetFixtures(mixed $source, string $assets): void
{
    if (! is_array($source)) return;
    foreach ($source as $key => $value) {
        if (in_array($key, ['thumbnail', 'logo'], true) && is_string($value)) imageFixture("$assets/$value");
        elseif (in_array($key, ['posters', 'screenshots'], true) && is_array($value)) {
            foreach ($value as $filename) imageFixture("$assets/$filename");
        } elseif ($key === 'screenshotsDirectory') {
            imageFixture("$assets/$value/z-first.png");
            imageFixture("$assets/$value/a-second.png");
            file_put_contents("$assets/$value/ignore.txt", 'not an image');
        } else assetFixtures($value, $assets);
    }
}

function expectFailure(string $name, callable $mutation, string $expected): void
{
    global $videoSource, $filmSource, $temporary;
    $videos = $videoSource;
    $films = $filmSource;
    $mutation($videos, $films);
    writeSource($videos, $films);
    try {
        PortfolioMedia\loadCatalog("$temporary/public", 'videography');
        PortfolioMedia\loadCatalog("$temporary/public", 'short-films');
    } catch (RuntimeException $exception) {
        check(str_contains($exception->getMessage(), $expected), "$name produced the wrong error: {$exception->getMessage()}");
        return;
    }
    throw new RuntimeException("$name unexpectedly passed validation");
}

try {
    assetFixtures($videoSource, "$temporary/public/portfolio/video");
    assetFixtures($filmSource, "$temporary/public/portfolio/short_film");
    $thumbnailFilename = $filmSource['collections'][1]['films'][0]['thumbnail'];
    $filmSource['imageAlts'][$thumbnailFilename] = 'A distinct description of the film thumbnail.';
    imageFixture("$temporary/public/portfolio/short_film/previews/preview-$thumbnailFilename.webp");
    $posterFilename = $filmSource['collections'][1]['films'][0]['posters'][0];
    imageFixture("$temporary/public/portfolio/short_film/previews/preview-$posterFilename.webp");
    $videoThumbnailFilename = $videoSource['sections'][0]['items'][0]['thumbnail'];
    imageFixture("$temporary/public/portfolio/video/previews/preview-$videoThumbnailFilename.webp");
    $screenshotFilename = 'shelter/z-first.png';
    imageFixture("$temporary/public/portfolio/short_film/previews/shelter/preview-z-first.png.webp");
    imageFixture("$temporary/public/portfolio/short_film/previews/shelter/preview-a-second.webp");
    $filmSource['imageAlts'][$screenshotFilename] = 'A distinct description of this particular screenshot.';
    writeSource($videoSource, $filmSource);
    $sections = PortfolioMedia\loadCatalog("$temporary/public", 'videography')['sections'];
    $films = PortfolioMedia\loadCatalog("$temporary/public", 'short-films');
    $collections = $films['collections'];
    check(array_column($sections, 'slug') === ['youtube-channel', 'springfest', 'commissions', 'studio-q'], 'section order changed');
    check(str_starts_with($sections[3]['logo']['src'], '/portfolio/video/logo-studio_q.webp?v=')
        && $sections[3]['logo']['alt'] === $videoSource['imageAlts']['logo-studio_q.webp'], 'experience logo or its authored alt text was lost');
    check(array_column($sections[0]['items'], 'slug') === ['room-review', 'move-in-vlog'], 'channel order changed');
    check(array_column($sections[1]['items'], 'slug') === ['springfest-2022', 'springfest-2023', 'springfest-2024'], 'Springfest order changed');
    check(array_column($sections[2]['groups'], 'slug') === ['echos-of-my-silence', 'lost-tribe'], 'commission order changed');
    check(array_column($sections[2]['groups'][1]['items'], 'date') === ['2023 Dec', '2021 Dec'], 'trailer order or supplied dates changed');
    check(array_column($sections[2]['groups'][1]['collections'][0]['items'], 'slug') === ['tzedakahthon', 'ukraine-relief', 'valorant-montage', 'multiversus'], 'other projects order changed');
    check(array_column($collections, 'slug') === ['street-drugs', 'filmography'], 'film collection order changed');
    check(array_column($collections[0]['films'], 'slug') === ['street_drugs', 'street_drugs_3', 'street_drugs_2'], 'STREET DRUGS order changed');
    check($collections[0]['presentation'] === 'series' && $collections[1]['presentation'] === 'filmography', 'series layout or default filmography layout was lost');
    check(array_column($collections[1]['films'], 'slug') === ['k_town_noir', 'shelter', 'the_bachelorette_party'], 'filmography order changed');
    check($films['featuredFilm'] === 'k_town_noir', 'featured film must remain a slug reference');
    check(count(array_filter(array_merge(...array_column($collections, 'films')), static fn(array $film): bool => $film['slug'] === 'k_town_noir')) === 1, 'featured metadata was duplicated');
    $upcoming = $collections[0]['films'][1];
    $planned = $collections[0]['films'][2];
    check($upcoming['video'] === null && $upcoming['thumbnail'] !== null, 'upcoming films must retain available artwork');
    check($upcoming['trailer'] === ['type' => 'hls', 'url' => '/media/street_drugs_3_teaser/master.m3u8'], 'trailer must use the same source normalization as a film');
    check($upcoming['synopsis'] === $filmSource['collections'][0]['films'][1]['synopsis'] && $upcoming['funFact'] !== '', 'upcoming copy was lost');
    check($upcoming['year'] === 'Est. 2027' && $planned['year'] === 'TBD', 'display years were lost');
    check($planned['status'] === '' && $planned['synopsis'] === $filmSource['collections'][0]['films'][2]['synopsis'], 'film without a status must preserve its synopsis');
    check($planned['video'] === null && $planned['trailer'] === null && $planned['thumbnail'] === null, 'planned films must support absent media');
    check(count(array_filter(array_merge(...array_column($collections, 'films')), static fn(array $film): bool => $film['trailer'] !== null)) === 1, 'only STREET DRUGS 3 has a trailer');
    check($collections[1]['films'][0]['video']['url'] === '/media/k_town_noir/master.m3u8', 'same-site HLS must use the public media path');
    check(str_starts_with($collections[1]['films'][0]['thumbnail']['src'], '/portfolio/short_film/' . rawurlencode($thumbnailFilename) . '?v='), 'thumbnail path or asset version missing');
    check($sections[0]['items'][0]['video']['embedUrl'] === 'https://www.youtube-nocookie.com/embed/Qs6sIiztsIQ?autoplay=1&rel=0', 'YouTube URL normalization failed');
    $expectedImages = [];
    foreach (new FilesystemIterator("$temporary/public/portfolio/short_film/the_bachelorette_party", FilesystemIterator::SKIP_DOTS) as $file) {
        if ($file->getExtension() === 'png') $expectedImages[] = $file->getFilename();
    }
    $screenshots = $collections[1]['films'][2]['screenshots'];
    check($collections[1]['films'][0]['thumbnail']['alt'] === $filmSource['imageAlts'][$thumbnailFilename], 'authored thumbnail alt text was not applied');
    check($collections[1]['films'][0]['thumbnail']['previewSrc'] === null, 'film thumbnails must ignore preview files');
    check($sections[0]['items'][0]['thumbnail']['previewSrc'] === null, 'video thumbnails must ignore preview files');
    check(str_contains($collections[1]['films'][0]['posters'][0]['previewSrc'], '/previews/preview-'), 'poster previews must still be discovered');
    $shelterImages = $collections[1]['films'][1]['screenshots'];
    $specificScreenshot = array_values(array_filter($shelterImages, static fn(array $image): bool => str_contains($image['src'], '/z-first.png')))[0];
    check($specificScreenshot['alt'] === $filmSource['imageAlts'][$screenshotFilename], 'discovered screenshot needs its own authored alt text');
    check(str_contains($specificScreenshot['previewSrc'], '/previews/shelter/preview-z-first.png.webp'), 'nested prefixed screenshot preview was not discovered');
    $webpScreenshot = array_values(array_filter($shelterImages, static fn(array $image): bool => str_contains($image['src'], '/a-second.png')))[0];
    check(str_contains($webpScreenshot['previewSrc'], '/previews/shelter/preview-a-second.webp'), 'manually named WebP still preview was not discovered');
    $videoThumbnail = $videoSource['sections'][0]['items'][0]['thumbnail'];
    check($sections[0]['items'][0]['thumbnail']['alt'] === $videoSource['imageAlts'][$videoThumbnail], 'video artwork descriptions must not use generic title text');
    $videoLogo = $videoSource['sections'][0]['logo'];
    check($sections[0]['logo']['alt'] === $videoSource['imageAlts'][$videoLogo], 'logo descriptions must be preserved');
    check(array_map(static fn(array $image): string => basename((string) parse_url($image['src'], PHP_URL_PATH)), $screenshots) === $expectedImages, 'directory discovery was sorted or unrelated files were included');
    check(count($collections[1]['films'][1]['screenshots']) === 2, 'Shelter screenshot directory was not compiled');
    check($collections[1]['films'][1]['posters'] === [], 'Shelter must support screenshots without posters');

    // Authors can deliberately reverse all source lists; the pipeline must follow them.
    $reordered = $filmSource;
    $reordered['collections'][0]['films'][1]['year'] = '2027 (estimated)';
    $reordered['collections'][1]['films'][0]['thumbnail'] = 'K-Town Noir (2024)-still.png';
    imageFixture("$temporary/public/portfolio/short_film/K-Town Noir (2024)-still.png");
    $reordered['collections'][1]['films'] = array_reverse($reordered['collections'][1]['films']);
    $reordered['collections'][1]['films'][0]['posters'] = array_reverse($reordered['collections'][1]['films'][0]['posters']);
    writeSource($videoSource, $reordered);
    $changed = PortfolioMedia\loadCatalog("$temporary/public", 'short-films')['collections'];
    check($changed[0]['films'][1]['year'] === '2027 (estimated)', 'edited display year was lost');
    check(str_starts_with($changed[1]['films'][2]['thumbnail']['src'], '/portfolio/short_film/K-Town%20Noir%20%282024%29-'), 'public image URLs must be encoded');
    check(array_column($changed[1]['films'], 'slug') === ['the_bachelorette_party', 'shelter', 'k_town_noir'], 'source edits did not change film order');
    check(str_contains($changed[1]['films'][0]['posters'][0]['src'], '%28BTS%29'), 'poster array order changed');
    $optional = $filmSource;
    foreach (['video', 'thumbnail', 'posters', 'synopsis', 'funFact'] as $field) unset($optional['collections'][1]['films'][1][$field]);
    writeSource($videoSource, $optional);
    $without = PortfolioMedia\loadCatalog("$temporary/public", 'short-films')['collections'][1]['films'][1];
    check($without['video'] === null, 'optional media must normalize to null');
    check($without['posters'] === [], 'optional galleries must normalize to arrays');

    // Labels never determine media availability, including a film with both sources.
    $displayOnly = $filmSource;
    $displayOnly['collections'][0]['films'][0]['status'] = 'coming soon';
    $displayOnly['collections'][0]['films'][0]['trailer'] = ['type' => 'youtube', 'url' => 'https://youtu.be/Qs6sIiztsIQ'];
    unset($displayOnly['collections'][0]['films'][1]['status']);
    writeSource($videoSource, $displayOnly);
    $independent = PortfolioMedia\loadCatalog("$temporary/public", 'short-films')['collections'][0]['films'];
    check($independent[0]['video'] === $collections[0]['films'][0]['video'], 'display status must not remove full-film playback');
    check($independent[0]['trailer']['type'] === 'youtube' && isset($independent[0]['trailer']['embedUrl']), 'YouTube trailers must normalize alongside full films');
    check($independent[1]['status'] === '' && $independent[1]['trailer'] === $upcoming['trailer'], 'missing status must not remove a trailer');

    expectFailure('empty year label', static function (&$v, &$f) { $f['collections'][0]['films'][1]['year'] = ' '; }, 'year: a nonempty string is required');
    expectFailure('invalid numeric year', static function (&$v, &$f) { $f['collections'][0]['films'][1]['year'] = 42; }, 'expected a four-digit year');
    expectFailure('invalid status text', static function (&$v, &$f) { $f['collections'][0]['films'][1]['status'] = []; }, 'status: expected a string or null');
    expectFailure('invalid trailer', static function (&$v, &$f) { $f['collections'][0]['films'][1]['trailer']['url'] = '/media/trailer.mp4'; }, 'trailer: HLS requires');

    expectFailure('missing slug', static function (&$v, &$f) { unset($f['collections'][1]['films'][0]['slug']); }, 'slug: a nonempty string is required');
    expectFailure('duplicate slug', static function (&$v, &$f) { $f['collections'][1]['films'][1]['slug'] = 'k_town_noir'; }, 'duplicate slug');
    expectFailure('bad reference', static function (&$v, &$f) { $f['featuredFilm'] = 'missing'; }, 'must reference exactly one canonical film');
    expectFailure('invalid film type', static function (&$v, &$f) { $f['collections'][1]['films'][0]['type'] = 'Movie'; }, 'expected Short Film or Documentary');
    expectFailure('invalid collection presentation', static function (&$v, &$f) { $f['collections'][0]['presentation'] = 'unknown'; }, 'expected filmography or series');
    expectFailure('invalid section kind', static function (&$v, &$f) { $v['sections'][0]['kind'] = 'generic'; }, 'expected channel, series, commissions or experience');
    expectFailure('missing thumbnail', static function (&$v, &$f) { $v['sections'][0]['items'][0]['thumbnail'] = 'missing.webp'; }, 'videography.sections[0].items[0].thumbnail: missing or invalid asset');
    expectFailure('missing poster', static function (&$v, &$f) { $f['collections'][1]['films'][0]['posters'] = ['missing.png']; }, 'posters[0]: missing or invalid asset');
    expectFailure('missing directory', static function (&$v, &$f) { $f['collections'][1]['films'][2]['screenshotsDirectory'] = 'missing'; }, 'screenshotsDirectory: missing or invalid directory');
    expectFailure('unsupported provider', static function (&$v, &$f) { $v['sections'][0]['items'][0]['video']['type'] = 'vimeo'; }, 'unsupported video provider');
    expectFailure('malformed video', static function (&$v, &$f) { $v['sections'][0]['items'][0]['video'] = 'None'; }, 'video: expected a JSON object');
    expectFailure('invalid YouTube host', static function (&$v, &$f) { $v['sections'][0]['items'][0]['video']['url'] = 'https://youtube.com.example.org/watch?v=Qs6sIiztsIQ'; }, 'invalid YouTube URL');
    expectFailure('invalid YouTube ID', static function (&$v, &$f) { $v['sections'][0]['items'][0]['video']['url'] = 'https://youtu.be/bad'; }, 'invalid YouTube URL');
    expectFailure('invalid HLS', static function (&$v, &$f) { $f['collections'][1]['films'][0]['video']['url'] = '/media/film.mp4'; }, 'ending in .m3u8');
    expectFailure('malformed list', static function (&$v, &$f) { $f['collections'] = 'None'; }, 'expected a JSON array');
    expectFailure('traversal', static function (&$v, &$f) { $f['collections'][1]['films'][0]['thumbnail'] = '../images/noir.png'; }, 'use a relative path');
    expectFailure('legacy path', static function (&$v, &$f) { $f['collections'][1]['films'][0]['thumbnail'] = '/public/images/noir.png'; }, 'legacy /public/images/ assets are disallowed');
    expectFailure('legacy browser path', static function (&$v, &$f) { $f['collections'][1]['films'][0]['thumbnail'] = '/images/noir.png'; }, 'legacy /public/images/ assets are disallowed');
    expectFailure('invalid image field', static function (&$v, &$f) { $f['collections'][1]['films'][0]['thumbnail'] = ['unexpected']; }, 'a nonempty string is required');
    expectFailure('invalid image alt', static function (&$v, &$f) { $f['imageAlts']['example.png'] = []; }, 'short-films.imageAlts.example.png: a nonempty string is required');
    expectFailure('mixed screenshot definitions', static function (&$v, &$f) { $f['collections'][1]['films'][2]['screenshots'] = []; }, 'use screenshots OR screenshotsDirectory');
    writeSource($videoSource, $filmSource);
    file_put_contents("$temporary/public/portfolio/short_film/short-films.json", '{bad json');
    check(PortfolioMedia\loadCatalog("$temporary/public", 'videography')['sections'] === $sections, 'invalid film JSON must not affect videography');
    try {
        PortfolioMedia\loadCatalog("$temporary/public", 'short-films');
        throw new RuntimeException('malformed JSON unexpectedly passed');
    } catch (RuntimeException $exception) {
        check(str_contains($exception->getMessage(), 'short-films: Syntax error'), 'malformed JSON must fail with its source name');
    }
    writeSource($videoSource, $filmSource);
    unlink("$temporary/public/portfolio/video/videography.json");
    check(PortfolioMedia\loadCatalog("$temporary/public", 'short-films') === $films, 'missing videography JSON must not affect short films');
    try {
        PortfolioMedia\loadCatalog("$temporary/public", 'unknown');
        throw new RuntimeException('unknown section unexpectedly passed');
    } catch (InvalidArgumentException $exception) {
        check(str_contains($exception->getMessage(), 'unknown'), 'unknown section should be identified');
    }
    fwrite(STDOUT, "Portfolio media: $checks checks passed.\n");
} finally {
    // Remove only this verified isolated fixture, never originals or a computed parent directory.
    $resolved = realpath($temporary);
    if ($resolved !== false && str_starts_with($resolved, realpath(sys_get_temp_dir()) . DIRECTORY_SEPARATOR . 'portfolio-media-tests-')) {
        $entries = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($resolved, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST);
        foreach ($entries as $entry) {
            if ($entry->isDir()) rmdir($entry->getPathname());
            else unlink($entry->getPathname());
        }
        rmdir($resolved);
    }
}
