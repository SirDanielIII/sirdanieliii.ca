<?php

declare(strict_types=1);

require_once __DIR__ . '/serve_json.php';

/**
 * Keep the API usable if a project is missing optional metadata.
 */
function defaultProject(string $folder, string $folderPath): array
{
    $thumbnailPath = $folderPath . DIRECTORY_SEPARATOR . 'icon.png';

    return [
        'title' => str_replace('_', ' ', $folder),
        'description' => '',
        'tags' => [],
        'thumbnail' => is_file($thumbnailPath) ? 'icon.png' : null,
        'version' => '',
        'lastUpdated' => date('Y-m-d', (int) filemtime($folderPath)),
        'colors' => [
            'light' => [
                'title' => '#6A35A5',
                'background' => '#F7F2FF',
                'description' => '#2D2338',
            ],
            'dark' => [
                'title' => '#BA85E8',
                'background' => '#1E0A3C',
                'description' => '#E6DFEC',
            ],
        ],
    ];
}

function normalizeActions(mixed $actions): object
{
    if (! is_array($actions)) return (object) [];
    $normalized = [];
    foreach (['download', 'github', 'visit'] as $key) {
        $value = $actions[$key] ?? null;
        if (is_string($value) && trim($value) !== '') $normalized[$key] = trim($value);
    }
    return (object) $normalized;
}

/** Keep partial theme overrides without assuming that either level is an object. */
function normalizeColors(mixed $colors, array $defaults): array
{
    if (! is_array($colors)) return $defaults;

    foreach ($defaults as $mode => $palette) {
        $values = is_array($colors[$mode] ?? null) ? $colors[$mode] : [];
        foreach (['title', 'version', 'background', 'description', 'accent', 'border', 'tagBackground', 'tagText'] as $key) {
            if (! is_string($values[$key] ?? null)) unset($values[$key]);
        }
        $colors[$mode] = array_replace($palette, $values);
    }
    return $colors;
}

function normalizeControls(mixed $controls): array
{
    if (! is_array($controls)) return [];
    $normalized = [];
    foreach ($controls as $action => $keys) {
        if (is_string($action) && trim($action) !== '' && is_string($keys) && trim($keys) !== '') {
            $normalized[trim($action)] = trim($keys);
        }
    }
    return $normalized;
}

function projectRecord(string $entry, string $folderPath, array $decoded): array
{
    $defaults = defaultProject($entry, $folderPath);
    $fields = $defaults + array_flip(['thumbnailAlt', 'showThumbnailBackground', 'actions', 'window']);
    $metadata = array_replace($defaults, array_intersect_key($decoded, $fields));

    // Search and the artwork fallback require strings. Optional fields can be explicitly null.
    foreach (['title', 'description'] as $key) {
        if (! is_string($metadata[$key])) $metadata[$key] = $defaults[$key];
    }
    foreach (['thumbnail', 'thumbnailAlt'] as $key) {
        if (isset($metadata[$key]) && ! is_string($metadata[$key])) {
            $metadata[$key] = $defaults[$key] ?? null;
        }
    }
    // Preserve numeric display values, including zero.
    foreach (['lastUpdated', 'version'] as $key) {
        $value = $metadata[$key];
        if ($value === null || is_string($value)) continue;
        if (! is_numeric($value) || ! is_finite((float) $value)) {
            $metadata[$key] = $defaults[$key];
        }
    }
    $metadata['colors'] = normalizeColors($metadata['colors'], $defaults['colors']);

    $tags = is_array($metadata['tags']) ? $metadata['tags'] : [];
    $tags = array_map('trim', array_filter($tags, 'is_string'));
    $metadata['tags'] = array_values(array_unique(array_filter($tags, 'strlen')));
    $metadata['actions'] = normalizeActions($metadata['actions'] ?? null);
    if (is_array($metadata['window'] ?? null)) {
        $window = $metadata['window'];
        $settings = array_intersect_key($window, array_flip(['embed', 'launchLabel', 'note']));
        $settings = array_filter(array_map('trim', array_filter($settings, 'is_string')));
        if (is_array($window['paragraphs'] ?? null) && array_is_list($window['paragraphs'])) {
            $paragraphs = array_map('trim', array_filter($window['paragraphs'], 'is_string'));
            $settings['paragraphs'] = array_values(array_filter($paragraphs, static fn(string $p): bool => $p !== ''));
        }
        $controls = normalizeControls($window['controls'] ?? null);
        if ($controls) $settings['controls'] = $controls;
        if (is_array($window['controlGroups'] ?? null)) {
            foreach ($window['controlGroups'] as $title => $group) {
                $bindings = normalizeControls($group);
                if (is_string($title) && trim($title) !== '' && $bindings) {
                    $settings['controlGroups'][trim($title)] = $bindings;
                }
            }
        }
        $metadata['window'] = (object) $settings;
    } else {
        unset($metadata['window']);
    }

    $metadata['folder'] = $entry;
    return $metadata;
}

serveJson(static function (): array {
    $projectsDir = __DIR__ . '/../projects';
    $results = [];
    foreach (new DirectoryIterator($projectsDir) as $entry) {
        if ($entry->isDot() || $entry->isLink() || ! $entry->isDir() || ! $entry->isReadable()) continue;
        $file = $entry->getPathname() . '/project.json';
        if (is_link($file) || ! is_file($file) || ! is_readable($file)) continue;

        $source = file_get_contents($file);
        if ($source === false) continue;
        try {
            $decoded = json_decode($source, true, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException $exception) {
            error_log("Invalid project metadata in $file: " . $exception->getMessage());
            continue;
        }
        if (! is_array($decoded)) continue;
        $results[] = projectRecord($entry->getFilename(), $entry->getPathname(), $decoded);
    }
    usort($results, static fn(array $a, array $b): int =>
        strcmp((string) $b['lastUpdated'], (string) $a['lastUpdated'])
        ?: strcasecmp($a['title'], $b['title'])
        ?: strcmp($a['folder'], $b['folder']));
    return $results;
}, allowQuery: true);
