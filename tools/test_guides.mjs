import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {categoryDetails, categoryLabel, guideResults, guideSearchText, guideTree, inCategory, revealGuide, toggleGuideBranch} from '../src/pages/guides/guideCatalog.ts';
import {activeChapter, isCustomGuideScript} from '../src/pages/guides/guideDocument.ts';
import {recipeMethodIndex} from '../src/pages/guides/recipeMethods.ts';

test('ginger tabs follow the query across chapters and fall back to the photographed method', () => {
    const html = readFileSync(new URL('../public/guides/recipes/moms-dumplings/index.html', import.meta.url), 'utf8');
    const tabs = [...html.matchAll(/<button [^>]*role="tab"[^>]*>/g)].map(([tag]) => ({
        value: tag.match(/value="([^"]+)"/)[1],
        getAttribute: name => tag.match(new RegExp(name + '="([^"]+)"'))[1],
    }));
    assert.deepEqual(tabs.map(tab => tab.value), ['raw', 'water', 'sauteed']);
    for (const value of [null, 'unknown', 'raw']) {
        assert.deepEqual(recipeMethodIndex(tabs, value, '#mix-the-filling'), {index: 0, panelLink: false});
    }
    for (const [index, tab] of tabs.entries()) {
        const id = tab.getAttribute('aria-controls');
        assert.ok(html.includes('id="' + id + '"'));
        assert.deepEqual(recipeMethodIndex(tabs, tab.value, '#fill-and-fold-the-dumplings'), {index, panelLink: false});
        assert.deepEqual(recipeMethodIndex(tabs, 'raw', '#' + id), {index, panelLink: true});
    }
});

test('only reloading a standalone guide enables native restoration before the reader mounts', () => {
    const script = readFileSync(new URL('../public/guides/_shared/guide.js', import.meta.url), 'utf8');
    const mode = (type, defer = false) => {
        const history = {scrollRestoration: 'manual'};
        const performance = {getEntriesByType: () => [{type}]};
        const document = {
            currentScript: {defer}, documentElement: {dataset: {}}, cookie: '',
            querySelector: () => null, addEventListener() {},
        };
        runInNewContext(script, {document, history, performance});
        if (!defer) assert.equal(document.title, 'Sir Daniel III');
        return history.scrollRestoration;
    };
    assert.equal(mode('reload'), 'auto');
    assert.equal(mode('reload', true), 'manual');
    assert.equal(mode('navigate'), 'manual');
    assert.equal(mode('back_forward'), 'manual');
});

test('guide enhancements preserve the updated date exactly as authored', () => {
    const script = readFileSync(new URL('../public/guides/_shared/guide.js', import.meta.url), 'utf8');
    const document = {currentScript: {defer: true}, addEventListener() {}};
    const enhance = runInNewContext(script + '\nenhanceGuide', {document});
    for (const textContent of ['2026-12-23', 'December 23, 2026', 'December 2026']) {
        const time = {textContent};
        const main = {
            querySelector: selector => selector.includes('.byline time') ? time : null,
            querySelectorAll: () => [],
        };
        enhance(main);
        enhance(main);
        assert.deepEqual(time, {textContent});
    }
});

test('only external guide links open a new tab, including on a local preview', () => {
    const location = new URL('http://localhost:5173/guides/notes/example/');
    const document = {currentScript: {defer: true}, addEventListener() {}};
    const script = readFileSync(new URL('../public/guides/_shared/guide.js', import.meta.url), 'utf8');
    const prepare = runInNewContext(script + '\nprepareGuideLinks', {document, location});
    const anchor = href => Object.assign(new URL(href, location), {
        relList: new Set(),
        removeAttribute(name) { delete this[name]; },
    });
    const internal = ['extra.html', '#details', '/guides/notes/other/#section', 'https://sirdanieliii.ca/',
        'https://www.sirdanieliii.ca/', 'https://blog.sirdanieliii.ca/'].map(anchor);
    internal[0].target = '_blank';
    const external = ['https://example.org/', 'https://sirdanieliii.ca.example.org/', 'https://notsirdanieliii.ca/'].map(anchor);
    prepare({querySelectorAll: () => [...internal, ...external]});
    for (const link of internal) assert.ok(!link.target || link.target === '_self', link.href);
    for (const link of external) {
        assert.equal(link.target, '_blank', link.href);
        assert.ok(link.relList.has('noopener'), link.href);
    }
});

test('both steps are reachable in a short recipe with only 150 pixels of scrolling', () => {
    const at = y => activeChapter([359 - y, 504 - y], 81, 994, y, 150);
    assert.deepEqual([0, 30, 55, 70, 150, 30, 0].map(at), [-1, 0, 0, 1, 1, 0, -1]);
});

test('the active chapter follows the text below the header and leaves the intro unselected', () => {
    const at = y => activeChapter([600 - y, 1300 - y, 2500 - y], 80, 880, y, 2600);
    // With 800 usable pixels the change happens 320 pixels below the header.
    assert.deepEqual([0, 199, 200, 899, 900, 2100].map(at), [-1, -1, 0, 0, 1, 2]);
    assert.equal(activeChapter([], 80, 880, 100, 1200), -1);
    assert.equal(activeChapter([150, 260], 80, 880, 0, 0), -1);
});

test('near the bottom each heading becomes active in order, including on mobile', () => {
    for (const [height, header] of [[844, 73], [1200, 81]]) {
        const at = y => activeChapter([450 - y, 1250 - y, 1690 - y], header, height, y, 2000 - height);
        const seen = new Set();
        for (let y = 0; y <= 2000 - height; y++) seen.add(at(y));
        assert.deepEqual([...seen], [-1, 0, 1, 2]);
    }
});

test('Cloudflare additions keep template guides inline with the photo viewer', () => {
    assert.equal(isCustomGuideScript('/guides/_shared/guide.js', ''), false);
    assert.equal(isCustomGuideScript('/guides/_shared/site.js', ''), false);
    assert.equal(isCustomGuideScript('https://static.cloudflareinsights.com/beacon.min.js/v123', ''), false);
    assert.equal(isCustomGuideScript(null, "window.__CF$cv$params={};var u='/cdn-cgi/challenge-platform/scripts/jsd/main.js'"), false);
});

test('independent guide scripts still require a separate frame', () => {
    assert.equal(isCustomGuideScript('./custom.js', ''), true);
    assert.equal(isCustomGuideScript(null, 'startRecipe();'), true);
    assert.equal(isCustomGuideScript('https://static.cloudflareinsights.com/beacon.min.js.extra', ''), true);
});

const guide = (category, slug, title) => ({
    url: `/guides/${category}/${slug}/`, category, title,
    description: '', author: '', chapters: [],
});
const parent = guide('local-ai', 'models', 'Models');
const child = guide('local-ai/models', 'getting-started', 'Getting started');
const sibling = guide('local-ai', 'models-v2', 'Models 2');

const library = {path: '/', children: guideTree([parent, child, sibling])};
const folder = library.children.get('local-ai');
const models = folder.children.get('models');
const other = folder.children.get('models-v2');
const initial = {expandedDocs: [], collapsedFolders: []};

test('page titles and arrows open independent branches and repeated selections never toggle them shut', () => {
    const first = revealGuide(initial, library, models.path);
    assert.deepEqual(first, toggleGuideBranch(initial, models));
    const both = revealGuide(first, library, other.path);
    assert.deepEqual(both.expandedDocs, [models.path, other.path]);
    assert.equal(revealGuide(both, library, models.path), both);
    const one = toggleGuideBranch(both, models);
    assert.deepEqual(one.expandedDocs, [other.path]);
    assert.equal(revealGuide(one, library, other.path), one);
    assert.deepEqual(initial, {expandedDocs: [], collapsedFolders: []});
});

test('closing a parent hides descendants and reopening it restores their choices', () => {
    const deep = revealGuide(initial, library, 'local-ai/models/getting-started');
    const hidden = toggleGuideBranch(toggleGuideBranch(deep, folder), library);
    assert.deepEqual(hidden.collapsedFolders, [folder.path, '/']);
    assert.deepEqual(hidden.expandedDocs, [models.path, 'local-ai/models/getting-started']);
    assert.deepEqual(revealGuide(hidden, library, '/').collapsedFolders, [folder.path]);
    assert.deepEqual(revealGuide(hidden, library, folder.path), deep);
    assert.deepEqual(toggleGuideBranch(toggleGuideBranch(hidden, library), folder), deep);
});

test('a direct link reveals the whole path, leaving unrelated choices intact', () => {
    const closed = {expandedDocs: [other.path], collapsedFolders: ['/', folder.path, 'recipes']};
    assert.deepEqual(revealGuide(closed, library, 'local-ai/models/getting-started'), {
        expandedDocs: [other.path, models.path, 'local-ai/models/getting-started'],
        collapsedFolders: ['recipes'],
    });
    assert.equal(revealGuide(closed, library, 'local-ai/not-found'), closed);
});

test('category tabs stay in navigation order with any new categories sorted afterwards', () => {
    const recipe = guide('recipes/dinner', 'chicken', 'Chicken');
    const blog = guide('blog', 'laptop', 'Laptop');
    const doc = guide('documentation', 'server', 'Server');
    const guides = [recipe, blog, doc, sibling, child, guide('art', 'painting', 'Painting')];
    const results = (id = '', query = '') => guideResults(guides, guideTree(guides), id, query, guides.map(guideSearchText));
    assert.deepEqual(results().tabs.map(tab => tab.path), ['documentation', 'blog', 'recipes', 'art', 'local-ai']);
    assert.deepEqual(results().filtered, [doc]);
    assert.deepEqual(results('local-ai').filtered, [child, sibling]);
    assert.deepEqual(results('local-ai/models').filtered, [child]);
    assert.deepEqual(results('missing').filtered, [doc]);
    assert.equal(categoryDetails(recipe.category).emoji, '🍳');
    assert.equal(categoryDetails(child.category).emoji, '📁');
    assert.equal(categoryDetails(blog.category).accent, 'violet');
    assert.deepEqual(guideResults([], new Map(), '', '', []), {tabs: [], category: '', filtered: []});
});

test('search updates all tab counts and preserves an explicitly selected tab', () => {
    const guides = [guide('documentation', 'server', 'Server'), guide('recipes', 'ribs', 'Ribs')];
    const results = id => guideResults(guides, guideTree(guides), id, 'ribs', guides.map(guideSearchText));
    assert.equal(results('').category, 'recipes');
    assert.deepEqual(results('documentation').filtered, []);
    assert.deepEqual(results('documentation').tabs.map(tab => tab.count), [0, 1]);
});

test('search finds an ampersand title with either spelling', () => {
    const ribs = guide('recipes', 'ribs', 'Sweet & Sour Pork Spare Ribs');
    const tree = guideTree([ribs]);
    for (const query of ['sweet & sour', 'sweet and sour pork']) {
        assert.deepEqual(guideResults([ribs], tree, '', query, [guideSearchText(ribs)]).filtered, [ribs]);
    }
});

test('guide search uses only the title and description', () => {
    const item = {...child, description: 'Quick tour', author: 'Daniel'};
    const tree = guideTree([item]);
    const results = query => guideResults([item], tree, '', query, [guideSearchText(item)]).filtered;
    assert.deepEqual(results('getting started'), [item]);
    assert.deepEqual(results('quick tour'), [item]);
    assert.deepEqual(results('daniel'), []);
    assert.deepEqual(results('models'), []);
});

test('guide category labels and descendant checks respect folder boundaries', () => {
    assert.equal(categoryLabel('local-ai/models/getting-started'), 'Local AI / Models / Getting Started');
    assert.ok(inCategory(child, ''));
    assert.ok(inCategory(child, 'local-ai/models'));
    assert.ok(inCategory(child, 'local-ai'));
    assert.equal(inCategory(child, 'local-ai/model'), false);
    assert.equal(inCategory(sibling, 'local-ai/models'), false);
});

test('sidebar and search use visible titles even when a child is discovered first', () => {
    const last = guide('blog', 'first', 'Zebra');
    const subpage = guide('blog/first', 'child', 'Ant');
    const second = guide('blog', 'third', 'Bear 10');
    const first = guide('blog', 'fourth', 'bear 2');
    const guides = [subpage, second, last, first];
    const roots = guideTree(guides);
    assert.deepEqual([...roots.get('blog').children.values()].map(n => n.guide), [first, second, last]);
    assert.deepEqual(guideResults(guides, roots, 'blog', 'bear', guides.map(guideSearchText)).filtered, [first, second]);
    assert.deepEqual(guides, [subpage, second, last, first]);
});

test('the guide tree retains page identities and descendant counts', () => {
    const root = guideTree([child, sibling, parent]);
    const category = root.get('local-ai');
    assert.equal(category.label, 'Local AI');
    assert.equal(category.count, 3);
    assert.deepEqual([...category.children.keys()], ['models', 'models-v2']);
    const models = category.children.get('models');
    assert.equal(models.guide, parent);
    assert.equal(models.count, 2);
    assert.equal(models.children.get('getting-started').guide, child);
    assert.equal(guideTree([]).size, 0);
});
