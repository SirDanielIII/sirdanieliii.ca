<?php

declare(strict_types=1);
require_once __DIR__ . '/serve_json.php';
require_once __DIR__ . '/guides/header.php';

// Skip private branches, invalid slugs and links at every level.
function guideFolders(string $parent): Generator
{
    try {
        $entries = new DirectoryIterator($parent);
    } catch (UnexpectedValueException $error) {
        if ($parent === Guides\ROOT) throw $error;
        return;
    }
    foreach ($entries as $item) {
        $name = $item->getFilename();
        $directory = Guides\childDirectory($parent, $name);
        if ($directory !== null) yield $name => $directory;
    }
}

// Match the shared reader's heading targets. Expanding a row needs no article request.
function guideChapters(DOMXPath $xpath): array
{
    // Sites with independent scripts or a custom base run in a separate frame.
    if ($xpath->evaluate('boolean(//base | //script[not(@src="/guides/_shared/guide.js" or @src="/guides/_shared/site.js")])')) {
        return [];
    }
    $chapters = [];
    $main = $xpath->query('//*[contains(concat(" ", normalize-space(@class), " "), " guide-layout ")]/main')->item(0);
    if (!$main) return [];
    $numbered = !$main->hasAttribute('data-unnumbered');
    // Ingredients is a chapter, but only recipe instructions count as steps.
    $recipe = $xpath->query('.//*[contains(concat(" ", normalize-space(@class), " "), " recipe ")]', $main)->item(0);
    $headings = $recipe ? $xpath->query('.//*[@id="ingredients"]/h2 | .//article//h2', $recipe) : $xpath->query('.//h2', $main);
    $number = 0;
    foreach ($headings as $heading) {
        $id = $heading->getAttribute('id');
        if ($id === '') $id = $heading->parentNode->getAttribute('id');
        if ($id === '') continue;
        $chapters[] = [
            'id' => $id,
            'title' => trim($heading->textContent),
            'number' => $numbered && !($recipe && $id === 'ingredients') ? ++$number : null,
        ];
    }
    return $chapters;
}

// Only the active guide needs full viewer records. A repeated cover is one slide.
function guidePhotos(mixed $path): ?array
{
    $directory = Guides\guideDirectory($path);
    if (!$directory || ($html = Guides\readGuide($directory)) === null) return null;
    $xpath = Guides\parse($html);
    $title = Guides\headerFields($xpath)['heading'];
    $photos = [];
    $links = $xpath->query('//main//a[contains(concat(" ", normalize-space(@class), " "), " photo ")]');
    foreach ($links as $link) {
        $href = preg_replace('~^\./~', '', trim($link->getAttribute('href')));
        if (isset($photos[$href])) continue;
        $photo = Guides\photoRecord($directory, "/guides/$path/", $title, $href);
        if (!$photo) continue;
        $image = $link->getElementsByTagName('img')->item(0);
        if ($image?->hasAttribute('alt')) $photo['alt'] = $image->getAttribute('alt');
        $photos[$href] = $photo;
    }
    return array_values($photos);
}

function guideCard(string $category, string $slug, string $directory, string $html): array
{
    $xpath = Guides\parse($html);
    $url = "/guides/$category/$slug/";
    $header = Guides\headerFields($xpath);
    $meta = $header['meta'];
    $position = $meta['guide-cover-position'] ?? '';
    // Older standalone pages may only have a title in the head.
    $title = $header['heading'] ?: trim($xpath->evaluate('string(/html/head/title)')) ?: ucwords(str_replace('-', ' ', $slug));
    return [
        'url' => $url,
        'category' => $category,
        'title' => $title,
        'chapters' => guideChapters($xpath),
        'description' => $header['intro'],
        'author' => $meta['author'] ?? '',
        'time' => $meta['guide-time'] ?? '',
        'colour' => preg_match('/^#[0-9a-f]{6}$/iD', $meta['guide-colour'] ?? '') ? $meta['guide-colour'] : '#e9c683',
        'cover' => Guides\coverImage($directory, $url, $header, listing: true)['src'],
        'coverPosition' => preg_match('/^(?:100|[0-9]{1,2})% (?:100|[0-9]{1,2})%$/D', $position)
            ? $position : '50% 50%',
    ];
}

function discoverGuides(string $folder, string $category): Generator
{
    foreach (guideFolders($folder) as $slug => $path) {
        $html = Guides\readGuide($path);
        if ($html !== null) yield guideCard($category, $slug, $path, $html);
        // A page can also have child pages.
        yield from discoverGuides($path, "$category/$slug");
    }
}

serveJson(static function (): ?array {
    if (isset($_GET['photos'])) return guidePhotos($_GET['photos']);

    $guides = [];
    foreach (guideFolders(Guides\ROOT) as $category => $folder) {
        foreach (discoverGuides($folder, (string) $category) as $guide) {
            $guides[] = $guide;
        }
    }
    usort($guides, static fn(array $a, array $b) =>
        strnatcasecmp($a['title'], $b['title']) ?: strcmp($a['url'], $b['url']));
    return $guides;
}, allowQuery: true);
