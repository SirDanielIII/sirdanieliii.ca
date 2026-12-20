<?php

declare(strict_types=1);

ini_set('display_errors', '0');
error_reporting(E_ALL);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

/**
 * End the request with a JSON error response.
 */
function respondWithError(string $message, int $status = 500): void
{
    http_response_code($status);
    echo json_encode(['error' => $message], JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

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

/**
 * Convert the former top-level link fields into the independent actions object.
 */
function normalizeActions(array $metadata): array
{
    $actions = isset($metadata['actions']) && is_array($metadata['actions'])
        ? $metadata['actions']
        : [];

    $legacyActions = [
        'download' => 'download',
        'github' => 'github',
        'link' => 'visit',
    ];

    foreach ($legacyActions as $legacyKey => $actionKey) {
        if (! isset($actions[$actionKey]) && isset($metadata[$legacyKey])) {
            $actions[$actionKey] = $metadata[$legacyKey];
        }
    }

    $normalized = [];
    foreach (['download', 'github', 'visit'] as $actionKey) {
        if (isset($actions[$actionKey]) && is_string($actions[$actionKey])) {
            $value = trim($actions[$actionKey]);
            if ($value !== '') {
                $normalized[$actionKey] = $value;
            }
        }
    }

    return $normalized;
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

$projectsDir = realpath(__DIR__ . '/../projects');

if ($projectsDir === false || ! is_dir($projectsDir)) {
    respondWithError('Projects directory not found.');
}

$results = [];
$entries = scandir($projectsDir);

if ($entries === false) {
    respondWithError('Projects directory could not be read.');
}

foreach ($entries as $entry) {
    if ($entry === '.' || $entry === '..') {
        continue;
    }

    $folderPath = $projectsDir . DIRECTORY_SEPARATOR . $entry;
    if (! is_dir($folderPath)) {
        continue;
    }

    $metadataFile = $folderPath . DIRECTORY_SEPARATOR . 'project.json';
    if (! is_file($metadataFile)) {
        continue;
    }
    try {
        $decoded = json_decode((string) file_get_contents($metadataFile), true, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException $exception) {
        error_log(sprintf('Invalid project metadata in %s: %s', $metadataFile, $exception->getMessage()));
        continue;
    }
    if (! is_array($decoded)) {
        continue;
    }

    $defaults = defaultProject($entry, $folderPath);
    $metadata = array_replace($defaults, $decoded);

    // Search and the artwork fallback require strings. Optional fields can be explicitly null.
    foreach (['title', 'description'] as $key) {
        if (! is_string($metadata[$key])) $metadata[$key] = $defaults[$key];
    }
    foreach (['thumbnail', 'thumbnailAlt'] as $key) {
        if (isset($metadata[$key]) && ! is_string($metadata[$key])) {
            $metadata[$key] = $defaults[$key] ?? null;
        }
    }
    // Older metadata can supply numeric display values, including zero.
    foreach (['lastUpdated', 'version'] as $key) {
        $value = $metadata[$key];
        if ($value === null || is_string($value)) continue;
        if (! is_numeric($value) || ! is_finite((float) $value)) {
            $metadata[$key] = $defaults[$key];
        }
    }
    $metadata['colors'] = normalizeColors($metadata['colors'], $defaults['colors']);

    $tags = isset($metadata['tags']) && is_array($metadata['tags']) ? $metadata['tags'] : [];
    $tags = array_map('trim', array_filter($tags, 'is_string'));
    $metadata['tags'] = array_values(array_unique(array_filter(
        $tags,
        static function (string $tag): bool {
            return $tag !== '';
        }
    )));
    $metadata['actions'] = normalizeActions($metadata);
    if (is_array($metadata['window'] ?? null)) {
        $window = $metadata['window'];
        $settings = array_intersect_key($window, array_flip(['embed', 'launchLabel', 'note']));
        $settings = array_filter(array_map('trim', array_filter($settings, 'is_string')));
        if (is_array($window['paragraphs'] ?? null) && array_is_list($window['paragraphs'])) {
            $paragraphs = array_map('trim', array_filter($window['paragraphs'], 'is_string'));
            $settings['paragraphs'] = array_values(array_filter($paragraphs, static fn(string $p): bool => $p !== ''));
        }
        if (is_array($window['controls'] ?? null)) {
            foreach ($window['controls'] as $action => $keys) {
                if (is_string($action) && trim($action) !== '' && is_string($keys) && trim($keys) !== '') {
                    $settings['controls'][trim($action)] = trim($keys);
                }
            }
        }
        $metadata['window'] = (object) $settings;
    } else {
        unset($metadata['window']);
    }

    foreach (['type', 'link', 'download', 'github'] as $legacyKey) {
        unset($metadata[$legacyKey]);
    }

    $metadata['folder'] = $entry;
    $results[] = $metadata;
}

usort($results, static function (array $left, array $right): int {
    $dateComparison = strcmp((string) ($right['lastUpdated'] ?? ''), (string) ($left['lastUpdated'] ?? ''));
    return $dateComparison !== 0
        ? $dateComparison
        : strcasecmp((string) ($left['title'] ?? ''), (string) ($right['title'] ?? ''));
});

try {
    echo json_encode(
        $results,
        JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE | JSON_THROW_ON_ERROR
    );
} catch (JsonException $exception) {
    respondWithError('Project metadata could not be encoded.');
}
