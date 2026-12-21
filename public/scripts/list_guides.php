<?php

declare(strict_types=1);
require_once __DIR__ . '/photography/catalog.php';

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

// Skip private branches, invalid slugs and links at every level.
function guideFolders(string $parent): Generator
{
    foreach (new DirectoryIterator($parent) as $item) {
        $name = $item->getFilename();
        if (preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/D', $name) && !$item->isLink() && $item->isDir() && $item->isReadable()) {
            yield $name => $item->getPathname();
        }
    }
}

// Match the shared reader's heading targets. Expanding a row needs no article request.
function guideChapters(DOMDocument $doc): array
{
    $xpath = new DOMXPath($doc);
    // Sites with independent scripts or a custom base run in a separate frame.
    if ($xpath->evaluate('boolean(//base | //script[not(@src="/guides/_shared/guide.js" or @src="/guides/_shared/site.js")])')) {
        return [];
    }
    $chapters = [];
    $main = $xpath->query('//*[contains(concat(" ", normalize-space(@class), " "), " guide-layout ")]/main')->item(0);
    if (!$main) return [];
    $numbered = !$main->hasAttribute('data-unnumbered');
    // Only the instructions belong in the recipe chapter list.
    $recipe = $xpath->query('.//*[contains(concat(" ", normalize-space(@class), " "), " recipe ")]', $main)->item(0);
    $headings = $recipe ? $xpath->query('.//article//h2', $recipe) : $xpath->query('.//h2', $main);
    foreach ($headings as $heading) {
        $id = $heading->getAttribute('id');
        if ($id === '') $id = $heading->parentNode->getAttribute('id');
        if ($id === '') continue;
        $chapters[] = [
            'id' => $id,
            'title' => trim($heading->textContent),
            'number' => $numbered ? count($chapters) + 1 : null,
        ];
    }
    return $chapters;
}

// Use the Photography catalogue for linked originals, keeping the article's reading order.
function guidePhotos(DOMDocument $doc, string $directory, string $url, string $title, string ...$covers): array
{
    $paths = [];
    $links = (new DOMXPath($doc))->query('//main//a[contains(concat(" ", normalize-space(@class), " "), " photo ")]');
    foreach ($links as $link) {
        $paths[] = $link->getAttribute('href');
    }
    // Header and thumbnail photos can be declared solely in the guide metadata.
    array_push($paths, ...$covers);
    $photos = [];
    foreach ($paths as $href) {
        $path = preg_replace('~^\./~', '', $href);
        if (isset($photos[$path])) continue;
        try {
            // Guides can also reuse the homepage server photo and caption.
            if ($path === '/SD_NAS.JPG') {
                $photos[$path] = Photography\record(dirname(__DIR__), 'SD_NAS.JPG', '/', $url, $title);
                continue;
            }
            if (!preg_match('~^photos/([^/]+)$~D', $path, $match)) continue;
            $filename = $match[1];
            if (!Photography\validImageFilename($filename)) continue;
            $folder = Photography\categoryDirectory($directory, 'photos');
            if (!is_file($folder . '/' . pathinfo($filename, PATHINFO_FILENAME) . '.json')) continue;
            $photos[$path] = Photography\record($folder, $filename, $url . 'photos/', $url, $title);
        } catch (Throwable $exception) {
            error_log("Guide photo $path in $url: " . $exception->getMessage());
        }
    }
    return $photos;
}

function guideThumbnail(array $photos, string $directory, string $url, string ...$paths): ?string
{
    foreach ($paths as $path) {
        if (isset($photos[$path])) return $photos[$path]['preview_src'] ?? $photos[$path]['src'];
        // A local image can also be published without a Photography sidecar.
        if (preg_match('~^(?:[\w-]+/)*[\w.-]+\.(?:webp|jpe?g|png|avif)$~iD', $path)
            && is_file($directory . '/' . $path)) return $url . $path;
    }
    return null;
}

function guideCard(string $category, string $slug, string $file): array
{
    $doc = new DOMDocument();
    $doc->loadHTML('<?xml encoding="UTF-8">' . file_get_contents($file), LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
    $meta = [];
    $xpath = new DOMXPath($doc);
    foreach ($xpath->query('//head/meta') as $tag) {
        $meta[strtolower($tag->getAttribute('name'))] = trim($tag->getAttribute('content'));
    }

    $url = "/guides/$category/$slug/";
    // Use the photo already in the header. Older guides can still name a cover in metadata.
    $headerPhoto = $xpath->evaluate('string(//main/header/a[contains(concat(" ", normalize-space(@class), " "), " photo ")]/@href)');
    $cover = preg_replace('~^\./~', '', $headerPhoto ?: ($meta['guide-cover'] ?? ''));
    $thumbnail = preg_replace('~^\./~', '', $meta['guide-thumbnail'] ?? '');
    $position = $meta['guide-cover-position'] ?? '';
    $order = is_numeric($meta['guide-order'] ?? null) ? (float) $meta['guide-order'] : 100;
    $title = trim($doc->getElementsByTagName('title')->item(0)?->textContent ?? '') ?: ucwords(str_replace('-', ' ', $slug));
    $photos = guidePhotos($doc, dirname($file), $url, $title, $cover, $thumbnail);
    return [
        'url' => $url,
        'category' => $category,
        'title' => $title,
        'photos' => array_values($photos),
        'chapters' => guideChapters($doc),
        'description' => $meta['description'] ?? '',
        'author' => $meta['author'] ?? '',
        'time' => $meta['guide-time'] ?? '',
        'colour' => preg_match('/^#[0-9a-f]{6}$/iD', $meta['guide-colour'] ?? '') ? $meta['guide-colour'] : '#e9c683',
        'tags' => array_values(array_unique(array_filter(array_map('trim', explode(',', $meta['keywords'] ?? ''))))),
        'cover' => guideThumbnail($photos, dirname($file), $url, $thumbnail, $cover),
        'coverPosition' => preg_match('/^(?:100|[0-9]{1,2})% (?:100|[0-9]{1,2})%$/D', $position)
            ? $position : '50% 50%',
        'order' => is_finite($order) ? $order : 100,
    ];
}

function discoverGuides(string $folder, string $category): Generator
{
    foreach (guideFolders($folder) as $slug => $path) {
        $file = $path . '/index.html';
        if (is_file($file) && !is_link($file) && is_readable($file)) {
            yield guideCard($category, $slug, $file);
        }
        // A page can also have child pages.
        yield from discoverGuides($path, "$category/$slug");
    }
}

$guides = [];
foreach (guideFolders(__DIR__ . '/../guides') as $category => $folder) {
    foreach (discoverGuides($folder, $category) as $guide) {
        $guides[] = $guide;
    }
}
usort($guides, static fn(array $a, array $b) =>
    $a['order'] <=> $b['order'] ?: strnatcasecmp($a['title'], $b['title']));
echo json_encode($guides, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
