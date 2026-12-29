import assert from 'node:assert/strict';
import test from 'node:test';
import {loadProjects, projectAssetUrl, projectWindowSearch, formatDate, formatVersion} from '../src/pages/projects/projects.ts';

test('project window URLs round-trip folder names and preserve unrelated parameters', () => {
    const search = projectWindowSearch('?ref=home&embed=old', 'My #1 & 2+');
    assert.deepEqual(new URLSearchParams(search).getAll('embed'), ['My #1 & 2+']);
    assert.equal(projectWindowSearch(search), 'ref=home');
    assert.equal(projectWindowSearch('?embed=Modern_Pong'), '');
});

test('relative project assets encode each path segment, leaving absolute paths intact', () => {
    assert.equal(projectAssetUrl('My #1', 'embed/art & fonts/50%.png'), '/projects/My%20%231/embed/art%20%26%20fonts/50%25.png');
    for (const url of ['/file.zip', '//example.org/a', 'https://example.org/a?q=2#b', 'data:image/png;base64,abc']) {
        assert.equal(projectAssetUrl('folder', url), url);
    }
});

test('project version and date labels preserve non-ISO values and existing prefixes', () => {
    assert.equal(formatDate('2026-01-04'), '01/04/2026');
    assert.equal(formatDate('2026 Jan'), '2026 Jan');
    assert.equal(formatDate(null), null);
    assert.equal(formatDate(0), null);
    assert.equal(formatDate(2021), '2021');
    assert.equal(formatVersion('V3a'), 'V3a');
    assert.equal(formatVersion('v1'), 'v1');
    assert.equal(formatVersion(1.5), 'v1.5');
});

test('project loading forwards cancellation and preserves server errors and valid defaults', async t => {
    const {signal} = new AbortController();
    const palette = {title: 'red', description: 'gray', background: 'white'};
    const project = {folder: 'p', title: 'Example', description: '', tags: [], actions: {},
        thumbnail: null, version: 0, lastUpdated: null, window: {}, colors: {light: palette, dark: palette}};
    let response;
    t.mock.method(globalThis, 'fetch', async (path, options) => {
        assert.equal(path, '/scripts/list_projects.php');
        assert.equal(options.headers.Accept, 'application/json');
        assert.equal(options.signal, signal);
        return response;
    });
    const projects = [project, {...project, folder: 'q', actions: {download: 'game.zip', visit: 'https://example.org'}}];
    response = Response.json(projects);
    assert.deepEqual(await loadProjects(signal), projects);
    response = Response.json({error: 'Offline'}, {status: 500});
    await assert.rejects(loadProjects(signal), /Offline/);
    response = Response.json({}, {status: 503});
    await assert.rejects(loadProjects(signal), /status 503/);
    for (const data of [{}, [null], [{...project, tags: [3]}], [{...project, colors: {}}]]) {
        response = Response.json(data);
        await assert.rejects(loadProjects(signal), /unexpected response/);
    }
});
