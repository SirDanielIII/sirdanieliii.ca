import assert from 'node:assert/strict';
import test from 'node:test';
import {categoryLabel, guideCardTags, guideSearchText, guideTree, inCategory} from '../src/pages/guides/guideCatalog.ts';
import {activeChapter, isCustomGuideScript} from '../src/pages/guides/guideDocument.ts';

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
    description: '', author: '', tags: [], chapters: [], photos: [],
});
const parent = guide('local-ai', 'models', 'Models');
const child = guide('local-ai/models', 'getting-started', 'Getting started');
const sibling = guide('local-ai', 'models-v2', 'Models 2');

test('recipe cards show every keyword in order, including nested recipes', () => {
    const tags = ['Shrimp', 'Stir fry', 'Ginger', 'Seafood', '炒虾'];
    for (const category of ['recipes', 'recipes/seafood']) {
        assert.deepEqual(guideCardTags({...child, category, tags}), tags);
    }
    assert.deepEqual(guideCardTags({...child, tags}), tags.slice(0, 3));
});

test('search includes formatted category, author and all keywords in their original field order', () => {
    const item = {...child, description: 'Quick tour', author: 'Daniel', tags: ['One', 'Two', 'Three', '食谱']};
    assert.equal(guideSearchText(item), 'Getting started Quick tour Local AI / Models Daniel One Two Three 食谱'.toLocaleLowerCase());
});

test('guide category labels and descendant checks respect folder boundaries', () => {
    assert.equal(categoryLabel('local-ai/models/getting-started'), 'Local AI / Models / Getting Started');
    assert.ok(inCategory(child, ''));
    assert.ok(inCategory(child, 'local-ai/models'));
    assert.ok(inCategory(child, 'local-ai'));
    assert.equal(inCategory(child, 'local-ai/model'), false);
    assert.equal(inCategory(sibling, 'local-ai/models'), false);
});

test('the guide tree retains discovery order, page identities and descendant counts', () => {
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
