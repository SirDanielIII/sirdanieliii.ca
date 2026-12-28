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
    const servicesTableReady = () => find('#service-map tbody tr') &&
        getComputedStyle(find('#service-map thead th:last-child')).textAlign === 'left' &&
        getComputedStyle(find('#service-map td')).textAlign === 'left';
    const search = value => {
        const input = find('input[type=search]');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
        input.dispatchEvent(new Event('input', {bubbles: true}));
    };
    const dialog = () => find('dialog[open]');
    const checkGuideCover = async (original = 'photos/finished-ribs.jpg') => {
        const selector = 'main > header a.photo[aria-haspopup="dialog"] img';
        await waitFor(() => find(selector)?.naturalWidth && find(selector).src.includes('.webp'), 'guide cover preview');
        const image = find(selector);
        const link = image.closest('a');
        const cover = new URL(original, location.href);
        if (link.pathname !== cover.pathname || !image.alt.trim() || document.querySelectorAll('main > header img').length !== 1) {
            throw new Error('Expected a single labelled header photo linked to the guide cover');
        }
        const {clientWidth: width, clientHeight: height} = image;
        if (!height || height > 320 || Math.abs(width / height - image.naturalWidth / image.naturalHeight) > .01) {
            throw new Error('Incorrect guide cover proportions');
        }
        if (innerWidth < 600 && image.getBoundingClientRect().top < find('main > header .details').getBoundingClientRect().bottom) {
            throw new Error('Mobile cover should follow the introduction');
        }
        return link;
    };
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
        const article = '/guides/recipes/moms-sweet-and-sour-pork/';
        const textOnly = '/guides/recipes/dads-ribs-and-carrots/';
        const row = path => find('main a[href="' + path + '"]');
        await waitFor(() => find('input[type=search]'), 'library');
        const photoRequests = () => performance.getEntriesByType('resource')
            .map(entry => new URL(entry.name)).filter(url => url.pathname === '/scripts/list_guides.php' && url.searchParams.has('photos'));
        if (photoRequests().length) throw new Error('Guide list loaded viewer metadata');
        const thumbs = [...document.querySelectorAll('main a img')];
        const width = innerWidth < 600 ? 72 : 108;
        if (!thumbs.length || thumbs.some(img => img.clientWidth !== width || img.clientHeight !== width * 2 / 3 ||
            getComputedStyle(img).objectFit !== 'cover')) throw new Error('Inconsistent guide thumbnails');
        const tabs = 'nav[aria-label="Guide categories"] a';
        const toggle = () => find('button[aria-controls="guide-search"]');
        const input = () => find('input[type=search]');
        const control = (innerWidth < 600 ? toggle() : input()).getBoundingClientRect();
        if (getComputedStyle(find(tabs).closest('nav').parentElement).position !== 'sticky' || !control.height ||
            [...document.querySelectorAll(tabs)].some(tab => {
                const rect = tab.getBoundingClientRect();
                return rect.bottom <= control.top || rect.top >= control.bottom;
            })) throw new Error('Expected sticky category tabs and search on one row');
        if ([...document.querySelectorAll('main h1, main h2')].some(h => !h.closest('a') && h.offsetHeight > 1) ||
            find('main').innerText.includes('Family recipes, things I’ve figured out')) throw new Error('Duplicate guide introduction');
        for (const [index, label] of ['Documentation', 'Blog', 'Recipes'].entries()) {
            const tab = document.querySelectorAll(tabs)[index];
            if (!tab?.textContent.includes(label) || !/\p{Extended_Pictographic}/u.test(tab.textContent)) {
                throw new Error('Missing category name or emoji for ' + label);
            }
            if (index) tab.click();
            await waitFor(() => find(tabs + '[aria-current="page"]')?.textContent.includes(label), label + ' tab');
            const rows = [...document.querySelectorAll('main a h2')];
            if (!rows.length || rows.some(title => !title.closest('a').pathname.startsWith('/guides/' + label.toLowerCase() + '/'))) {
                throw new Error('Expected only ' + label + ' guides');
            }
            const titles = rows.map(title => title.textContent);
            const sorted = [...titles].sort(new Intl.Collator('en-CA', {numeric: true, sensitivity: 'base'}).compare);
            if (titles.some((title, index) => title !== sorted[index])) throw new Error('Guide titles out of order in ' + label);
        }
        if (location.search !== '?category=recipes' || !find('#guide-tree [aria-current="page"]')?.textContent.includes('Recipes')) {
            throw new Error('Category URL and sidebar should match Recipes');
        }
        const fallback = row(textOnly);
        if (fallback.querySelector('img') || !fallback.querySelector('span svg') ||
            fallback.querySelector('h2').getBoundingClientRect().left !== row(article).querySelector('h2').getBoundingClientRect().left) {
            throw new Error('Missing or misaligned category icon');
        }
        const recipes = () => find('#guide-tree button[aria-controls="group-recipes"]');
        const guideArrow = path => find('#guide-tree a[href="' + path + '"]')?.previousElementSibling;
        const menu = () => find('button[aria-controls="guide-panel"]');
        const setMenu = async open => {
            if (innerWidth > 960) return;
            if (menu().ariaExpanded !== String(open)) menu().click();
            await waitFor(() => menu().ariaExpanded === String(open), 'mobile guide menu');
        };
        await setMenu(true);
        if (recipes().ariaExpanded === 'true') recipes().click();
        await waitFor(() => recipes().ariaExpanded === 'false', 'collapsed Recipes category');
        await setMenu(false);
        fallback.click();
        await waitFor(() => location.pathname === textOnly && find('main > header h1'), 'text-only guide');
        await waitFor(() => recipes().ariaExpanded === 'true' &&
            find('#group-recipes:not([hidden]) a[aria-current="page"]')?.pathname === textOnly,
            'Recipes automatically expanded to reveal the current guide');
        if (find('main > header :is(img, .photo, svg)')) throw new Error('Unexpected header placeholder');
        if (photoRequests().length) throw new Error('Text-only guide fetched photo metadata');
        if (location.hash) throw new Error('Expected a guide link without a chapter');
        await setMenu(true);
        const step = () => find('#guide-tree a[href="' + textOnly + '#step-2"]');
        await waitFor(() => step()?.offsetHeight &&
            find('#guide-tree a[aria-current="page"]').previousElementSibling.ariaExpanded === 'true',
            'chapter links automatically expanded on opening a guide');
        step().click();
        await waitFor(() => location.hash === '#step-2' && step()?.getAttribute('aria-current') === 'location' &&
            menu().ariaExpanded === 'false', 'selected recipe step');
        history.go(-2);
        await waitFor(() => row(article), 'back to guide list');
        await waitFor(() => recipes().ariaExpanded === 'true' && guideArrow(textOnly)?.ariaExpanded === 'true',
            'expanded recipe and category retained on Back');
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
        search('Woks of Life');
        await waitFor(() => row(article), 'recipe description search');
        search('糖醋排骨');
        await waitFor(() => !row(article) && document.body.innerText.includes('Nothing matched'), 'recipe subtitle excluded from search');
        search('Spare Ribs');
        await waitFor(() => row(article) && new URLSearchParams(location.search).get('q') === 'Spare Ribs' &&
            find(tabs + '[aria-current="page"] small')?.textContent === '1', 'filtered recipe and tab count');
        const thumbnail = row(article).querySelector('img');
        if (thumbnail.clientWidth !== width) throw new Error('First result thumbnail changed size after filtering');
        row(article).click();
        const cover = await checkGuideCover();
        await waitFor(() => cover.id.startsWith('photo-') && !cover.id.startsWith('photo-guide-'), 'stable cover photo ID');
        const requests = photoRequests();
        if (!requests.length || requests.some(url => url.searchParams.get('photos') !== article.slice('/guides/'.length, -1))) {
            throw new Error('Photo requests should target the active recipe only');
        }
        const bothExpanded = () => [article, textOnly].every(path => guideArrow(path)?.ariaExpanded === 'true');
        await waitFor(bothExpanded, 'opening a second guide leaves the first expanded');
        await setMenu(true);
        recipes().click();
        await waitFor(() => recipes().ariaExpanded === 'false', 'hide both recipes');
        recipes().click();
        await waitFor(() => recipes().ariaExpanded === 'true' && bothExpanded(), 'restore both expanded recipes');
        await setMenu(false);
        if (new URL(cover.querySelector('img').src).pathname !== new URL(thumbnail.src).pathname) {
            throw new Error('Guide header and thumbnail should share a preview');
        }
        await waitFor(() => find('.ingredients input'), 'recipe enhancements');
        const reference = find('main a[href="' + textOnly + '#step-1"]');
        if (!reference || reference.target) throw new Error('The linked recipe should stay in this tab');
        const external = find('main .references a[href^="https://"]');
        if (external?.target !== '_blank' || !external.relList.contains('noopener')) {
            throw new Error('An external reference should open in a new tab');
        }
        find('.ingredients input').click();
        reference.click();
        await waitFor(() => location.pathname === textOnly && location.hash === '#step-1' &&
            find('#guide-tree a[aria-current="location"]')?.hash === '#step-1', 'linked recipe in the same tab');
        history.back();
        await waitFor(() => location.pathname === article && find('.ingredients input')?.checked, 'original recipe state');
        await waitFor(bothExpanded, 'both recipes still open after following a chapter link and going back');
        await setMenu(true);
        guideArrow(textOnly).click();
        await waitFor(() => guideArrow(textOnly).ariaExpanded === 'false' && guideArrow(article).ariaExpanded === 'true',
            'collapse one recipe independently');
        await setMenu(false);
        cover.click();
        await waitFor(() => dialog()?.querySelector('.viewer-image img') && location.search.includes('photo='), 'guide photo');
        await waitFor(() => dialog()?.querySelector('dl'), 'original photo metadata');
        if (new URL(dialog().querySelector('.viewer-image img').src).pathname !== cover.pathname) {
            throw new Error('Viewer did not open the original cover');
        }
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
        await waitFor(() => row(article) && find('input[type=search]').value === 'Spare Ribs', 'restored search');
        if (guideArrow(textOnly)?.ariaExpanded !== 'false' || guideArrow(article)?.ariaExpanded !== 'true') {
            throw new Error('Photo and search navigation changed the recipe expansion state');
        }
        history.forward();
        await waitFor(() => find('.ingredients input')?.checked, 'cached ingredients');
        await checkGuideCover();
        const sheet = name => find('link[href="/guides/_shared/' + name + '.css"]')?.sheet;
        await setMenu(true);
        find('#guide-tree a[href="/guides/blog/the-legendary-hp-laptop/"]').click();
        await waitFor(() => find('main .prose') && sheet('article') && !sheet('recipe'), 'blog styles');
        history.back();
        await waitFor(() => find('.ingredients input')?.checked && sheet('recipe') && !sheet('article'), 'restored recipe styles');
        for (const item of document.querySelectorAll('.ingredients li')) {
            if (item.querySelectorAll('input[type=checkbox]').length !== 1) throw new Error('Missing or repeated ingredient control');
        }
    } else if (location.pathname === '/guides/documentation/sd-nas/services/services.html') {
        const back = find('.service-sheet nav a');
        if (back?.pathname !== '/guides/documentation/sd-nas/' || back.hash !== '#services') {
            throw new Error('Services must link back to the SD_NAS services chapter');
        }
        await waitFor(servicesTableReady, 'left-aligned standalone services table');
    } else if (location.pathname === '/guides/recipes/moms-dumplings/') {
        await waitFor(() => find('#guide-tree a[aria-current="location"]')?.hash === '#ingredients' &&
            find('#ingredients input') && find('#ingredients .photo[aria-haspopup="dialog"]'), 'ingredients chapter');
        const link = find('#guide-tree a[aria-current="location"]');
        const first = link.closest('li').nextElementSibling.querySelector('a');
        if (link.textContent !== 'Ingredients' || first.hash !== '#step-1' || !first.textContent.startsWith('1. ') ||
            find('#ingredients .section-number') || find('#step-1 .section-number')?.textContent.trim() !== '1.') {
            throw new Error('Ingredients should precede the first numbered recipe step');
        }
        const ingredients = find('#ingredients').getBoundingClientRect();
        const step = find('#step-1').getBoundingClientRect();
        if (ingredients.bottom > step.top || Math.abs(ingredients.width - step.width) > 1) {
            throw new Error('The checklist should span the recipe above the instructions');
        }
    } else if (['/guides/recipes/dads-ribs-and-carrots/', '/guides/documentation/sd-nas/'].includes(location.pathname)) {
        const chapter = location.pathname.includes('/recipes/') ? '#step-1' : '#remote-access';
        await waitFor(() => {
            const header = find('.site-shell > header')?.getBoundingClientRect();
            const nav = find('nav[aria-label="Guide navigation"]')?.getBoundingClientRect();
            const number = find(chapter + ' .section-number')?.getBoundingClientRect();
            if (!header?.height || !nav?.height || !number || !find('#guide-tree a')) return false;
            const offset = innerWidth <= 960 ? nav.bottom : header.bottom;
            return location.hash === chapter && Math.abs(nav.top - header.bottom) < 2 &&
                number.top >= offset && number.bottom <= innerHeight;
        }, 'site header, guide navigation and visible chapter ' + chapter);
        const mobile = innerWidth <= 960;
        const menu = find('button[aria-controls="guide-panel"]');
        if (mobile) {
            if (menu.ariaExpanded !== 'false') throw new Error('The guide menu obscures the linked chapter');
            menu.click();
        }
        await waitFor(() => {
            const selected = document.querySelectorAll('#guide-tree a[aria-current="location"]');
            if (selected.length !== 1 || selected[0].hash !== chapter) return false;
            const row = selected[0].getBoundingClientRect();
            const tree = find('#guide-tree').getBoundingClientRect();
            return row.height && row.top >= tree.top - 1 && row.bottom <= tree.bottom + 1;
        }, 'expanded guide and highlighted chapter in the sidebar');
        const arrow = find('#guide-tree a[aria-current="page"]').previousElementSibling;
        arrow.click();
        await waitFor(() => arrow.ariaExpanded === 'false', 'manual collapse of the linked guide');
        if (mobile) menu.click();
        if (!location.pathname.includes('/recipes/')) {
            await waitFor(() => find('.parts table tbody tr'), 'saved PC parts table');
            await waitFor(servicesTableReady, 'left-aligned embedded services table');
            const source = new DOMParser().parseFromString(await (await fetch('services/services.html')).text(), 'text/html');
            const rows = root => [...root.querySelectorAll('#service-map tbody tr')].map(row => row.textContent.trim());
            if (JSON.stringify(rows(document)) !== JSON.stringify(rows(source))) {
                throw new Error('Inline services must match the standalone table');
            }
        }
    } else if (location.pathname.startsWith('/guides/documentation/local-ai-infrastructure/')) {
        if (location.pathname.endsWith('/')) await checkGuideCover('photos/rtx-5090.jpg');
        await waitFor(() => find('#architecture button.ai-explore'), 'interactive infrastructure diagram');
        const categories = [...document.querySelectorAll('#architecture button.ai-category')];
        if (categories.length !== 3) throw new Error('Expected services, MCP servers and Skills');
        find('#architecture button.ai-explore').click();
        await waitFor(() => dialog()?.querySelector('.lc-setup .lc-skills'), 'full LibreChat setup');
        const groups = [...dialog().querySelectorAll('.lc-group')];
        if (groups.length !== 3 || dialog().scrollWidth > dialog().clientWidth) {
            throw new Error('Missing or overflowing LibreChat panels');
        }
        if (innerWidth >= 1200 && innerHeight >= 900 && dialog().scrollHeight > dialog().clientHeight) {
            throw new Error('The LibreChat overview should fit the desktop dialog');
        }
        for (const [i, group] of groups.entries()) {
            const rows = group.querySelectorAll('.lc-list button, summary');
            if (!rows.length || !rows[0].offsetHeight || !categories[i].textContent.includes(String(rows.length))) {
                throw new Error('LibreChat category does not match its panel: ' + categories[i].textContent);
            }
            rows[0].click();
        }
        if (dialog().querySelectorAll('.lc-page:not([hidden])').length !== 2 || !dialog().querySelector('.lc-skills details[open]')) {
            throw new Error('Services, MCP servers and Skills must open independently');
        }
        dialog().querySelector('form button').click();
        await waitFor(() => !dialog(), 'close LibreChat setup');
        categories[2].click();
        await waitFor(() => dialog()?.querySelector('.lc-skills') === document.activeElement, 'focus Skills');
        if (dialog().querySelector('.lc-page:not([hidden]), details[open]')) {
            throw new Error('Reopening LibreChat should show the complete overview');
        }
        dialog().querySelector('form button').click();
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
        '/guides/', '/guides/recipes/moms-dumplings/#ingredients', '/guides/recipes/dads-ribs-and-carrots/#step-1',
        '/guides/documentation/sd-nas/#remote-access',
        '/guides/documentation/sd-nas/services/services.html', '/guides/documentation/local-ai-infrastructure/',
        '/guides/documentation/local-ai-infrastructure/architecture.html',
        '/merch/', '/missing-test-page/',
    ]) {
        browser('navigate_page', page, '--url', origin + path);
        const result = browser('evaluate_script', checkPage.toString(), '--pageId', page);
        assert.match(result.message ?? '', /\n"passed"\n/, JSON.stringify(result));
        console.log(viewport, path, 'passed');
    }
}
