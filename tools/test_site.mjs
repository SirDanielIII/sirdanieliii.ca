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
        const folder = new URLSearchParams(location.search).get('embed');
        if (folder) {
            const projects = await (await fetch('/scripts/list_projects.php')).json();
            const project = projects.find(item => item.folder === folder);
            await waitFor(() => dialog()?.querySelector('iframe'), 'shared project window');
            const paragraphs = [...dialog().querySelectorAll('aside p')].map(p => p.textContent);
            const expected = [project.description, ...project.window.paragraphs, project.window.note].filter(Boolean);
            if (JSON.stringify(paragraphs) !== JSON.stringify(expected)) throw new Error('Unexpected window text');
            const rows = [...dialog().querySelectorAll('.game-controls dl > div')];
            const controls = rows.map(row => [row.querySelector('dt').textContent, row.querySelector('dd').textContent]);
            if (JSON.stringify(controls) !== JSON.stringify(Object.entries(project.window.controls ?? {}))) {
                throw new Error('Unexpected game controls');
            }
            for (const row of rows) {
                const keycaps = [...row.querySelectorAll('kbd')].map(key => key.textContent);
                const alternatives = row.querySelector('dd').textContent.split(/\s+(?:or|\/)\s+/i);
                if (JSON.stringify(keycaps) !== JSON.stringify(alternatives)) throw new Error('Unexpected keycaps');
            }
            if (rows.some((row, i) => row.scrollWidth > row.clientWidth ||
                (i && row.getBoundingClientRect().top < rows[i - 1].getBoundingClientRect().bottom))) {
                throw new Error('Game controls overflow or overlap');
            }
            if (dialog().scrollWidth > dialog().clientWidth) throw new Error('Project window overflow');
            dialog().querySelector('[data-viewer-close]').click();
            await waitFor(() => !dialog() && location.search === '?ref=test' && location.hash === '#games', 'direct link close');
            return 'passed';
        }
        const count = document.querySelectorAll('article').length;
        search(' unlikely-nonexistent-project ');
        await waitFor(() => !find('article') && document.body.innerText.includes('NO PROJECTS FOUND'), 'no results');
        search('  PYGaMe ');
        await waitFor(() => find('article [aria-haspopup=dialog]'), 'tag search');
        search('');
        await waitFor(() => document.querySelectorAll('article').length === count, 'all projects');
        const opener = find('article a[aria-haspopup=dialog][href*="embed=Modern_Pong"]');
        const url = opener.href;
        opener.click();
        await waitFor(() => location.href === url && dialog()?.querySelector('iframe')?.src ===
            location.origin + '/projects/Modern_Pong/embed/index.html', 'embedded project');
        history.back();
        await waitFor(() => !dialog() && !location.search && document.activeElement === opener, 'back to projects');
        history.forward();
        await waitFor(() => dialog() && location.href === url, 'forward to project');
        dialog().querySelector('[data-viewer-close]').click();
        await waitFor(() => !dialog() && !location.search && document.activeElement === opener, 'project focus return');
    } else if (location.pathname === '/guides/') {
        await waitFor(() => find('input[type=search]'), 'library');
        const photoRequests = () => performance.getEntriesByType('resource')
            .map(entry => new URL(entry.name)).filter(url => url.pathname === '/scripts/list_guides.php' && url.searchParams.has('photos'));
        if (photoRequests().length) throw new Error('Guide list loaded viewer metadata');
        const thumbs = [...document.querySelectorAll('main a img')];
        const width = innerWidth < 600 ? 72 : 108;
        if (thumbs.some(img => img.clientWidth !== width || img.clientHeight !== width * 2 / 3 ||
            getComputedStyle(img).objectFit !== 'cover')) throw new Error('Inconsistent guide thumbnails');
        const tabs = find('nav[aria-label="Guide categories"]');
        const toggle = () => find('button[aria-controls="guide-search"]');
        const input = () => find('input[type=search]');
        const control = (innerWidth < 600 ? toggle() : input()).getBoundingClientRect();
        if (getComputedStyle(tabs.parentElement).position !== 'sticky' || !control.height ||
            [...tabs.querySelectorAll('a')].some(tab => {
                const rect = tab.getBoundingClientRect();
                return rect.bottom <= control.top || rect.top >= control.bottom;
            })) throw new Error('Expected sticky category tabs and search on one row');
        if (innerWidth < 600) {
            const collapsed = () => toggle().ariaExpanded === 'false' && !input().offsetWidth;
            const focused = () => toggle().ariaExpanded === 'true' && input().offsetWidth && document.activeElement === input();
            if (!collapsed()) throw new Error('Mobile search should start collapsed');
            toggle().click();
            await waitFor(focused, 'mobile search focus');
            toggle().click();
            await waitFor(collapsed, 'mobile search collapse');
            toggle().click();
            await waitFor(focused, 'mobile search reopening');
        }
        search(' unlikely-nonexistent-guide ');
        await waitFor(() => document.body.innerText.includes('Nothing matched'), 'empty guides');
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
    for (const path of [
        '/', '/projects/', '/projects/?ref=test&embed=Modern_Pong#games',
        '/projects/?ref=test&embed=Modern_Snek#games', '/projects/?ref=test&embed=Snooze_Lose_Repeat#games',
        '/guides/', '/merch/', '/missing-test-page/',
    ]) {
        browser('navigate_page', page, '--url', origin + path);
        const result = browser('evaluate_script', checkPage.toString(), '--pageId', page);
        assert.match(result.message ?? '', /\n"passed"\n/, JSON.stringify(result));
        console.log(viewport, path, 'passed');
    }
}
