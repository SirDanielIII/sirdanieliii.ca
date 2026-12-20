import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {afterEach, test} from 'node:test';
import {runInNewContext} from 'node:vm';
import {getSavedTheme, hasVisitedBefore, markAsVisited, saveTheme} from '../src/utils/cookies.ts';

afterEach(() => {
    delete globalThis.document;
    delete globalThis.window;
});

test('only known cookie names and values select a theme or suppress the notice', () => {
    globalThis.document = {cookie: 'other_sd_theme=light; sd_theme=auto; sd_visited=1'};
    assert.equal(getSavedTheme(), null);
    assert.equal(hasVisitedBefore(), false);
    document.cookie = 'other=1; sd_theme=%6Cight; sd_visited=true';
    assert.equal(getSavedTheme(), 'light');
    assert.equal(hasVisitedBefore(), true);
    document.cookie = 'sd_theme=dark';
    assert.equal(getSavedTheme(), 'dark');
});

test('preferences keep their lifetime, site-wide scope and protocol-specific flags', () => {
    globalThis.document = {};
    globalThis.window = {location: {protocol: 'http:'}};
    saveTheme('light');
    assert.equal(document.cookie, 'sd_theme=light; Path=/; Max-Age=31536000; SameSite=Lax');
    window.location.protocol = 'https:';
    markAsVisited();
    assert.equal(document.cookie, 'sd_visited=true; Path=/; Max-Age=31536000; SameSite=Lax; Secure');
});

test('a malformed preference leaves the other preference readable', () => {
    globalThis.document = {cookie: 'sd_theme=%; sd_visited=true'};
    assert.equal(getSavedTheme(), null);
    assert.equal(hasVisitedBefore(), true);
    document.cookie = 'sd_theme=light; sd_visited=%C3';
    assert.equal(getSavedTheme(), 'light');
    assert.equal(hasVisitedBefore(), false);
});

function blockedCookies() {
    throw new DOMException('Cookie access denied', 'SecurityError');
}

test('missing or blocked cookie storage permits reads and writes', () => {
    for (const doc of [undefined, Object.defineProperty({}, 'cookie', {get: blockedCookies, set: blockedCookies})]) {
        globalThis.document = doc;
        globalThis.window = {location: {protocol: 'https:'}};
        assert.equal(getSavedTheme(), null);
        assert.equal(hasVisitedBefore(), false);
        saveTheme('dark');
        markAsVisited();
    }
});

// Guide HTML runs this script before React. The main site includes it with defer.
const guideScript = readFileSync(new URL('../public/guides/_shared/guide.js', import.meta.url), 'utf8');

function guideTheme(getCookie, defer = false) {
    const document = {
        currentScript: {defer},
        documentElement: {dataset: {}},
        querySelector: () => null,
        addEventListener() {},
    };
    Object.defineProperty(document, 'cookie', {get: getCookie});
    runInNewContext(guideScript, {document});
    return document.documentElement.dataset.theme;
}

test('only standalone guides initialize a theme before React loads', () => {
    assert.equal(guideTheme(() => 'sd_visited=true; sd_theme=light'), 'light');
    assert.equal(guideTheme(() => ''), 'dark');
    assert.equal(guideTheme(blockedCookies, true), undefined);
});

test('standalone guides fall back to dark when cookies are blocked', () => {
    assert.equal(guideTheme(blockedCookies), 'dark');
});
