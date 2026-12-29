<?php

declare(strict_types=1);

namespace Guides;

require_once __DIR__ . '/../photography/catalog.php';

const ROOT = __DIR__ . '/../../guides';

// Discovery, the HTML renderer and the photo viewer use the same public paths.
function childDirectory(string $parent, string $slug): ?string
{
    if (!preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/D', $slug)) return null;
    $directory = $parent . '/' . $slug;
    return !is_link($directory) && is_dir($directory) && is_readable($directory) ? $directory : null;
}

function guideDirectory(mixed $path): ?string
{
    if (!is_string($path) || !str_contains($path, '/')) return null;
    $directory = ROOT;
    foreach (explode('/', $path) as $slug) {
        $directory = childDirectory($directory, $slug);
        if ($directory === null) return null;
    }
    return $directory;
}

function readGuide(string $directory): ?string
{
    $file = $directory . '/index.html';
    if (is_link($file) || !is_file($file) || !is_readable($file)) return null;
    // An upload can replace the file between discovery and this read.
    $html = @file_get_contents($file);
    if ($html === false || trim($html) === '') return null;
    if (str_contains($html, '/guides/_shared/guide.js') && stripos($html, '</main>') === false) return null;
    return $html;
}

function parse(string $html): \DOMXPath
{
    $doc = new \DOMDocument();
    $doc->loadHTML('<?xml encoding="UTF-8">' . $html, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
    return new \DOMXPath($doc);
}

// The catalogue and link previews read the same heading, introduction and cover.
function headerFields(\DOMXPath $xpath): array
{
    $text = static function (string $query) use ($xpath): string {
        $value = $xpath->evaluate("string($query)");
        return trim(preg_replace('/\s+/u', ' ', $value));
    };
    $header = '(//main/header)[1]';
    $byClass = static fn(string $name) => "contains(concat(' ', normalize-space(@class), ' '), ' $name ')";
    $photo = "($header/a[" . $byClass('photo') . '])[1]';
    $meta = [];
    foreach ($xpath->query('/html/head/meta[@name]') as $tag) {
        $meta[strtolower($tag->getAttribute('name'))] = trim($tag->getAttribute('content'));
    }

    return [
        'meta' => $meta,
        // An undated draft can use its visible status in place of a duration.
        'time' => $meta['guide-time'] ?? $text("$header//p[" . $byClass('byline') . ' and not(time)]'),
        'heading' => $text("$header//h1"),
        'intro' => $text("$header//*[" . $byClass('details') . ']') ?: ($meta['description'] ?? ''),
        'cover' => preg_replace('~^\./~', '', trim($xpath->evaluate("string($photo/@href)"))),
        'preview' => preg_replace('~^\./~', '', $text("$photo//img/@src")),
        'alt' => $text("$photo//img/@alt"),
    ];
}

// Resolve one photo at a time so sharing a guide never loads its entire gallery.
function photoRecord(string $directory, string $url, string $title, string $path): ?array
{
    try {
        if (!preg_match('~^photos/([^/]+)$~D', $path, $match) || !\Photography\validImageFilename($match[1])) {
            return null;
        }
        $folder = \Photography\categoryDirectory($directory, 'photos');
        if (!is_file($folder . '/' . pathinfo($match[1], PATHINFO_FILENAME) . '.json')) return null;
        return \Photography\record($folder, $match[1], $url . 'photos/', $url, $title);
    } catch (\Throwable $exception) {
        error_log("Guide photo $path in $url: " . $exception->getMessage());
        return null;
    }
}

// Guides can also use a local image without a Photography sidecar.
function localImage(string $directory, string $url, string $path): ?string
{
    if (!preg_match('~^(?:[\w-]+/)*[\w.-][\w. -]*\.(?:webp|jpe?g|png|avif)$~iD', $path)) return null;
    $file = realpath($directory . '/' . $path);
    if (!$file || !str_starts_with($file, realpath($directory) . DIRECTORY_SEPARATOR) || !is_file($file)) return null;
    return $url . implode('/', array_map('rawurlencode', explode('/', $path)));
}

// The optional listing thumbnail never replaces the cover in a shared link.
function coverImage(string $directory, string $url, array $header, bool $listing = false): array
{
    if ($listing && !empty($header['meta']['guide-thumbnail'])) {
        $path = preg_replace('~^\./~', '', $header['meta']['guide-thumbnail']);
        $photo = photoRecord($directory, $url, $header['heading'], $path);
        $src = $photo['preview_src'] ?? $photo['src'] ?? localImage($directory, $url, $path);
        if ($src) return ['src' => $src, 'alt' => $photo['alt'] ?? ''];
    }
    $photo = photoRecord($directory, $url, $header['heading'], $header['cover']);
    return [
        'src' => $photo['preview_src'] ?? localImage($directory, $url, $header['preview'])
            ?? $photo['src'] ?? localImage($directory, $url, $header['cover']),
        'alt' => $header['alt'] ?: ($photo['alt'] ?? $header['heading']),
    ];
}
