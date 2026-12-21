<?php

declare(strict_types=1);

namespace Guides;

require_once __DIR__ . '/header.php';

const ORIGIN = 'https://sirdanieliii.ca';
const SITE_TITLE = 'Sir Daniel III';

function render(string $html, string $directory, string $url): string
{
    $xpath = parse($html);
    $header = headerFields($xpath);
    $title = $header['heading'];
    $intro = $header['intro'];
    // Leave independent HTML pages and their own metadata alone.
    $end = stripos($html, '</head>');
    if ($title === '' || $end === false) return $html;

    $cover = coverImage($directory, $url, $header);
    $canonical = ORIGIN . $url;
    $tags = [];
    if (!$xpath->evaluate('boolean(/html/head/title)')) {
        $tags[] = '<title>' . SITE_TITLE . '</title>';
    }
    $tags[] = '<link rel="canonical" href="' . $canonical . '">';
    $properties = [
        'og:site_name' => SITE_TITLE,
        'og:type' => 'article',
        'og:url' => $canonical,
        'og:title' => $title,
        'og:description' => $intro,
        'twitter:card' => $cover['src'] ? 'summary_large_image' : 'summary',
        'twitter:title' => $title,
        'twitter:description' => $intro,
    ];
    if (!isset($header['meta']['description'])) $properties['description'] = $intro;
    $image = $cover['src'] ?? '/profile.webp';
    if ($cover['src'] || is_file(dirname(__DIR__, 2) . $image)) {
        $alt = $cover['src'] ? $cover['alt'] : SITE_TITLE . ' avatar';
        foreach (['og:image', 'twitter:image'] as $key) {
            $properties[$key] = ORIGIN . $image;
            $properties[$key . ':alt'] = $alt;
        }
    }
    foreach ($properties as $key => $value) {
        if ($value === '') continue;
        $attribute = str_starts_with($key, 'og:') ? 'property' : 'name';
        $escaped = htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $tags[] = sprintf('<meta %s="%s" content="%s">', $attribute, $key, $escaped);
    }

    // Insert before guide.js creates a fallback title. Preserve the source markup,
    // particularly relative links, inline code and HTML5 elements.
    $script = stripos($html, '<script');
    $position = $script === false ? $end : min($script, $end);
    return substr_replace($html, implode("\n    ", $tags) . "\n    ", $position, 0);
}

ini_set('display_errors', '0');
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
$path = $_GET['path'] ?? null;
$directory = guideDirectory($path);
if (!$directory || ($html = readGuide($directory)) === null) {
    http_response_code(404);
    exit('Guide not found.');
}
echo render($html, $directory, "/guides/$path/");
