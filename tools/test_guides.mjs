import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {parseParts, summarize} from '../public/guides/documentation/sd-nas/pcpartpicker/pcpartpicker-data.js';
import {mirrorPairs, raidCapacities} from '../public/guides/documentation/sd-nas/storage.js';
import {categoryDetails, categoryLabel, guideResults, guideSearchText, guideTree, inCategory, revealGuide, toggleGuideBranch} from '../src/pages/guides/guideCatalog.ts';
import {activeChapter, isCustomGuideScript} from '../src/pages/guides/guideDocument.ts';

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
    const location = new URL('http://localhost:5173/guides/documentation/sd-nas/');
    const document = {currentScript: {defer: true}, addEventListener() {}};
    const script = readFileSync(new URL('../public/guides/_shared/guide.js', import.meta.url), 'utf8');
    const prepare = runInNewContext(script + '\nprepareGuideLinks', {document, location});
    const anchor = href => Object.assign(new URL(href, location), {
        relList: new Set(),
        removeAttribute(name) { delete this[name]; },
    });
    const internal = ['services/services.html', '#services', '/guides/recipes/ribs/#step-1', 'https://sirdanieliii.ca/',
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

test('the complete infrastructure diagram and LibreChat setup remain reachable without JavaScript', () => {
    const folder = new URL('../public/guides/documentation/local-ai-infrastructure/', import.meta.url);
    const read = file => readFileSync(new URL(file, folder), 'utf8');
    const article = read('index.html');
    const diagram = read('architecture.html');
    assert.match(article, /<a\b(?=[^>]*\bid="architecture")[^>]*href="architecture\.html"/);
    assert.doesNotMatch(article, /<figure\b[^>]*\bid="architecture"/);
    const figure = diagram.match(/<figure\b[^>]*\bid="architecture"[^>]*>[\s\S]*?<\/figure>/)?.[0];
    assert.ok(figure, 'The standalone page must contain the diagram');
    assert.match(figure, /<details\b[^>]*\bid="docker"/);
    const toolsLink = figure.match(/<a\b[^>]*href="librechat-services\.html"[^>]*>[\s\S]*?<\/a>/)?.[0];
    assert.ok(toolsLink, 'The tools must remain reachable through a normal link');
    assert.match(toolsLink.replace(/<[^>]+>/g, ' '), /\bExplore tools\b/i);
    assert.match(read('librechat-services.html'), /<section\b[^>]*\blc-skills\b/);
});

test('SD_NAS embeds the standalone services table and links back to the same chapter', () => {
    const folder = new URL('../public/guides/documentation/sd-nas/', import.meta.url);
    const article = readFileSync(new URL('index.html', folder), 'utf8');
    const services = readFileSync(new URL('services/services.html', folder), 'utf8');
    assert.match(article, /<a\b[^>]*id="service-map"[^>]*data-guide-table[^>]*href="services\/services\.html"/);
    assert.doesNotMatch(article, /<table\b[^>]*id="service-map"/);
    assert.match(services, /<table\b[^>]*id="service-map"/);
    assert.match(services, /href="\.\.\/#services"/);
    assert.match(article, /<h2 id="services">/);
});

test('SD_NAS keeps all three VPN configurations readable without the tab controls', () => {
    const folder = new URL('../public/guides/documentation/sd-nas/', import.meta.url);
    const article = readFileSync(new URL('index.html', folder), 'utf8');
    const standalone = readFileSync(new URL('vpn/vpn.html', folder), 'utf8');
    assert.match(article, /<a\b[^>]*data-diagram="vpn"[^>]*href="vpn\/vpn\.html"/);
    assert.match(standalone, /href="\.\.\/#vpn"/);
    const figure = standalone.match(/<figure\b[^>]*id="vpn-bridge"[^>]*>[\s\S]*?<\/figure>/)?.[0];
    assert.ok(figure);
    assert.equal(figure.match(/<svg\b[^>]*role="img"/g)?.length, 3);
    assert.doesNotMatch(figure, /<div\b[^>]*class="arp-row"[^>]*\bhidden\b/);
    for (const [, id] of figure.matchAll(/<use href="#([^"]+)"/g)) {
        assert.ok(figure.includes('id="' + id + '"'), 'Missing shared diagram element ' + id);
    }
});

test('SD_NAS keeps both replaceable exports separate from the diagram and its archive note', () => {
    const folder = new URL('../public/guides/documentation/sd-nas/', import.meta.url);
    const read = file => readFileSync(new URL(file, folder), 'utf8');
    const diagram = read('pcpartpicker/pcpartpicker-diagram.html');
    assert.ok(read('index.html').includes('href="pcpartpicker/pcpartpicker-diagram.html"'));
    assert.match(diagram, /class="parts-caption"[^>]*>[^<]*<time\b/);
    assert.ok(diagram.includes('https://ca.pcpartpicker.com/user/SirDaniel_da3rd/saved/DWC28d'));
    for (const build of ['current', 'original']) {
        const file = 'pcpartpicker-' + build + '-build.html';
        assert.ok(diagram.includes('href="' + file + '"'));
        const source = read('pcpartpicker/' + file);
        assert.match(source, /<table\b[^>]*\bpcpp-part-list\b/);
        assert.doesNotMatch(source, /<(?:html|head|body|script|style|caption)\b/i);
    }
});

// Only the table DOM used by the parts parser is needed in Node.
function partsTable(rows) {
    const header = ['Type', 'Item', 'Price'];
    return {rows: [header, ...rows].map(row => ({
        closest: selector => row === header && selector === 'thead' ? header : null,
        getAttribute: () => null,
        cells: row.map(value => {
            const [textContent, href] = Array.isArray(value) ? value : [value];
            return {
                textContent,
                getAttribute: () => null,
                querySelector: selector => selector === 'a[href]' && href
                    ? {getAttribute: key => key === 'href' ? href : null} : null,
            };
        }),
    }))};
}

test('SD_NAS mirrors follow the configured products across reordered exports and ignore spare disks', () => {
    const disk = (id, tb) => ['Storage', [`Drive ${id} ${tb} TB Internal Hard Drive`, `https://ca.pcpartpicker.com/product/${id}/disk`], '$10'];
    const a = disk('abc', 12);
    const b = disk('def', 16);
    const parts = parseParts(partsTable([b, disk('spare', 8), a, b, a])).parts;
    const pairs = mirrorPairs(parts, ['abc', 'def']);
    assert.deepEqual(pairs.map(pair => pair.capacity), ['12 TB', '16 TB']);
    assert.deepEqual(pairs.map(pair => pair.model), ['Drive abc', 'Drive def']);
    assert.equal(pairs.reduce((sum, pair) => sum + pair.tb, 0), 28);
    assert.equal(mirrorPairs(parts, ['abc', 'spare']), null);
    assert.equal(mirrorPairs(parts, ['abc', 'abc']), null);
    assert.equal(mirrorPairs(parts, ['missing']), null);
    assert.equal(mirrorPairs(parseParts(partsTable([a, a, a, a])).parts, ['abc', 'abc']).length, 2);
});

test('RAID example capacities follow the example disk count and size', () => {
    assert.deepEqual(raidCapacities(6, 8), [['RAID 0', 48], ['RAID 5', 40], ['RAID 6', 32], ['RAID 10', 24]]);
});

test('PCPartPicker exports count each kit once and sum actual prices across repeated models', () => {
    const kit = ['Example 32 GB (2 x 16 GB) DDR4-3200 CL16 Memory', 'https://ca.pcpartpicker.com/product/ab12CD/kit'];
    const {parts, warning} = parseParts(partsTable([
        ['CPU', 'Example 3.6 GHz 8-Core Processor', '$0.00'],
        ['Memory', kit, '$100.25'],
        ['Memory', kit, '$89.75'],
        ['Storage', 'Example 12 TB 7200 RPM Internal Hard Drive', '$1,099.95'],
        ['Storage', 'Example 1 TB NVMe Solid State Drive', '$99.05 @ Amazon Canada'],
        ['', 'Prices include shipping, taxes, rebates, and discounts', ''],
        ['', 'Total', '$1,389.00'],
        ['', 'Generated by PCPartPicker', ''],
    ]));
    assert.ok(!warning);
    assert.equal(parts.length, 4);
    const ram = parts.find(part => part.kind === 'ram');
    assert.equal(ram.quantity, 2);
    assert.equal(ram.cost, 19000);
    const {cores, ramGB, hddTB, total} = summarize(parts);
    assert.deepEqual({cores, ramGB, hddTB, total}, {cores: 8, ramGB: 64, hddTB: 12, total: 138900});
});

test('raw PCPartPicker purchases distinguish custom drives, controllers and networking', () => {
    const {parts, warning} = parseParts(partsTable([
        ['Custom', 'DVD±RW DL Writer SATA Optical Drive', '\n  Purchased For $0.00\n'],
        ['Custom', 'PCIe SATA 3.0 Card for Hard Disk Optical Drive SSD', 'Purchased For $50.09'],
        ['Custom', '8-Port 10G Ethernet Switch, 160Gbps Switching Capacity', 'Purchased For $305.99'],
        ['Custom', '10Gbps PCIe to RJ45 Network Card', 'Purchased For $70.99'],
        ['', 'Prices include shipping, taxes, rebates, and discounts', ''],
        ['', 'Total', '$427.07'],
        ['', 'Generated by PCPartPicker 2026-12-26 14:14 EST-0500', ''],
    ]));
    assert.equal(warning, '');
    assert.deepEqual(parts.map(part => part.kind), ['optical', 'sata', 'switch', 'nic']);
    assert.equal(parts[0].cost, 0);
    assert.equal(summarize(parts).gbps, 10);
    assert.equal(summarize(parts).total, 42707);
});

test('onboard Ethernet contributes speed without adding a separate purchase', () => {
    const {parts} = parseParts(partsTable([
        ['Motherboard', 'Example ATX Motherboard · Onboard 1 GbE', '$119.99'],
        ['Network card', '10 GbE PCIe adapter', '$70.99'],
    ]));
    const original = summarize(parts.slice(0, 1));
    assert.equal(original.total, 11999);
    assert.equal(original.onboardNetwork, true);
    assert.equal(original.gbps, 1);
    assert.equal(summarize(parts).onboardNetwork, false);
    assert.equal(summarize(parts).gbps, 10);
});

test('custom parts count toward cost, but only adapters determine network speed', () => {
    const {parts, warning} = parseParts(partsTable([
        ['Custom', 'Gigabit PCIe network card', '$10.00'],
        ['Custom', '2.5 GbE PCIe network card', '$20.00'],
        ['Custom', '8-Port 10G Ethernet Switch', '$90.00'],
        ['Custom', 'Rack shelf', '$15.00'],
        ['Total', '$120.00'],
    ]));
    assert.ok(warning, 'A stale total should be flagged');
    assert.equal(summarize(parts).gbps, 2.5);
    assert.equal(summarize(parts).total, 13500);
    assert.equal(summarize(parts.filter(part => part.kind !== 'switch')).total, 4500);
    assert.equal(parts.find(part => part.kind === 'other').name, 'Rack shelf');
});

test('missing prices and unknown specifications never become zero or a partial total', () => {
    const {parts, warning} = parseParts(partsTable([
        ['Storage', '500 GB Hard Drive', '$45.00'],
        ['Storage', 'Hard Drive', '–'],
        ['Memory', 'DDR5 kit', '$0.00'],
    ]));
    const {total, ramGB, hddTB, driveCount} = summarize(parts);
    assert.ok(warning);
    assert.deepEqual({total, ramGB, hddTB, driveCount}, {total: null, ramGB: null, hddTB: null, driveCount: 2});
    assert.equal(summarize(parts.slice(0, 1)).hddTB, 0.5);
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
