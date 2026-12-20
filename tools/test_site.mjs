// Use a disposable page on the local dev server, as in portfolio/test_viewers.mjs.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';

const [cli, page, origin = 'http://localhost:5173'] = process.argv.slice(2);
assert.ok(cli && page, 'Pass the Chrome DevTools CLI JavaScript entry point and a disposable page ID.');
const browser = (...args) => JSON.parse(execFileSync(process.execPath, [cli, ...args, '--output-format', 'json'], {encoding: 'utf8'}));

async function checkPage() {
    const find = selector => document.querySelector(selector);
    const waitFor = async (predicate, description) => {
        for (let i = 0; i < 200; i++) {
            if (predicate()) return;
            await new Promise(resolve => setTimeout(resolve, 50));
        }
        throw new Error('Timed out waiting for ' + description + ' at ' + location.href);
    };
    const search = value => {
        const input = find('input[type=search]');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
        input.dispatchEvent(new Event('input', {bubbles: true}));
    };
    const dialog = () => find('dialog[open]');
    if (location.pathname === '/') {
        await waitFor(() => find('#home-section-projects'), 'home cards');
        const toggle = find('button[title="Toggle Theme"]');
        const before = toggle.ariaLabel;
        toggle.click();
        await waitFor(() => toggle.ariaLabel !== before, 'theme change');
        toggle.click();
        await waitFor(() => toggle.ariaLabel === before, 'theme restoration');

        // Simulate one unavailable catalog per route without modifying public files.
        const original = window.fetch;
        try {
            for (const [route, endpoint, ready] of [
                ['projects', '/scripts/list_projects.php', 'article h2'],
                ['guides', '/scripts/list_guides.php', 'input[type=search]'],
                ['portfolio', '/portfolio/portfolio.json', '#collections'],
            ]) {
                let calls = 0;
                window.fetch = async (url, options) => {
                    if (url === endpoint && ++calls === 1) return Response.json({error: 'Unavailable'}, {status: 503});
                    return original(url, options);
                };
                find('#home-section-' + route).closest('a').click();
                const retry = () => [...document.querySelectorAll('button')].find(button =>
                    button.textContent.trim().toLowerCase() === 'try again');
                await waitFor(retry, route + ' error');
                retry().click();
                await waitFor(() => find(ready), route + ' retry');
                if (calls !== 2) throw new Error('Unexpected request count for ' + route + ': ' + calls);
                history.back();
                await waitFor(() => find('#home-section-projects'), 'back to home');
            }

            // An abandoned project request must be cancelled, even if a response arrives later.
            let pending;
            window.fetch = (url, options) => {
                if (url !== '/scripts/list_projects.php') return original(url, options);
                return new Promise(resolve => { pending = {signal: options.signal, resolve}; });
            };
            find('#home-section-projects').closest('a').click();
            await waitFor(() => pending && find('[aria-label="Loading projects"]'), 'pending projects');
            history.back();
            await waitFor(() => pending.signal.aborted && find('#home-section-projects'), 'request cancellation');
            pending.resolve(Response.json([]));
        } finally {
            window.fetch = original;
        }
    } else if (location.pathname === '/projects/') {
        await waitFor(() => find('article h2'), 'project cards');
        const count = document.querySelectorAll('article').length;
        search(' unlikely-nonexistent-project ');
        await waitFor(() => !find('article') && document.body.innerText.includes('NO PROJECTS FOUND'), 'no results');
        search('  PYGaMe ');
        await waitFor(() => find('article [aria-haspopup=dialog]'), 'tag search');
        search('');
        await waitFor(() => document.querySelectorAll('article').length === count, 'all projects');
        const opener = find('article a[aria-haspopup=dialog]');
        opener.click();
        await waitFor(() => dialog()?.querySelector('iframe')?.src === opener.href, 'embedded project');
        dialog().querySelector('[data-viewer-close]').click();
        await waitFor(() => !dialog() && document.activeElement === opener, 'project focus return');
    } else if (location.pathname === '/guides/') {
        const article = '/guides/recipes/moms-sweet-and-sour-pork/';
        await waitFor(() => find('input[type=search]'), 'library');
        search(' unlikely-nonexistent-guide ');
        await waitFor(() => document.body.innerText.includes('Nothing matched'), 'empty guides');
        search('Spare Ribs');
        const card = () => find('a[href="' + article + '"] h2');
        await waitFor(() => card() && new URLSearchParams(location.search).get('q') === 'Spare Ribs', 'guide search');
        card().click();
        await waitFor(() => find('.ingredients input') && find('a.photo[aria-haspopup]'), 'recipe enhancements');
        find('.ingredients input').click();
        find('a.photo').click();
        await waitFor(() => dialog() && location.search.includes('photo='), 'guide photo');
        const first = location.search;
        find('.viewer-navigation button:last-child').click();
        await waitFor(() => location.search !== first, 'next guide photo');
        history.back();
        await waitFor(() => !dialog() && !location.search.includes('photo='), 'back to recipe');
        document.querySelectorAll('a.photo')[1].click();
        await waitFor(() => dialog() && location.search !== first, 'reopened guide photo');
        find('[data-viewer-close]').click();
        await waitFor(() => !dialog() && !location.search.includes('photo='), 'close guide photo');
        history.back();
        await waitFor(() => card() && find('input[type=search]').value === 'Spare Ribs', 'restored search');
        history.forward();
        await waitFor(() => find('.ingredients input')?.checked, 'cached ingredients');
    } else if (location.pathname === '/merch/') {
        await waitFor(() => find('article button[aria-haspopup=dialog]'), 'merch');
        find('article button[aria-haspopup=dialog]').click();
        await waitFor(dialog, 'purchase dialog');
        dialog().querySelector('h2').click();
        if (!dialog()) throw new Error('Inside click closed merch');
        dialog().dispatchEvent(new MouseEvent('click', {bubbles: true, clientX: -1, clientY: -1}));
        await waitFor(() => !dialog() && document.body.style.overflow !== 'hidden', 'backdrop dismissal');
    } else {
        await waitFor(() => find('#not-found-title'), '404 page');
    }
    if (document.documentElement.scrollWidth > innerWidth) throw new Error('Horizontal overflow');
    return 'passed';
}

for (const viewport of ['1366x900x1', '390x844x1,mobile,touch']) {
    browser('emulate', page, '--viewport', viewport);
    for (const path of ['/', '/projects/', '/guides/', '/merch/', '/missing-test-page/']) {
        browser('navigate_page', page, '--url', origin + path);
        const result = browser('evaluate_script', checkPage.toString(), '--pageId', page);
        assert.match(result.message ?? '', /\n"passed"\n/, JSON.stringify(result));
        console.log(viewport, path, 'passed');
    }
}
