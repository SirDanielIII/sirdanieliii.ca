// Optional enhancements. The text, photos and navigation also work without JavaScript.
// Run in the head so a saved light theme never paints with the dark palette.
if (!document.currentScript.defer) {
    // Static copies opened without the PHP renderer still get the site title.
    if (!document.title) document.title = 'Sir Daniel III';
    const root = document.documentElement;
    root.dataset.guide = '';
    // The article already exists in the HTML. Let the browser restore it before
    // the first paint on reload. React takes over for subsequent navigation.
    if (globalThis.performance?.getEntriesByType('navigation')[0]?.type === 'reload') {
        history.scrollRestoration = 'auto';
    }
    try {
        root.dataset.theme = document.cookie.split('; ').includes('sd_theme=light') ? 'light' : 'dark';
    } catch {
        root.dataset.theme = 'dark';
    }
    const colour = document.querySelector('meta[name="guide-colour"]')?.content;
    if (/^#[0-9a-f]{6}$/i.test(colour)) root.style.setProperty('--guide-colour', colour);
    document.addEventListener('DOMContentLoaded', () => {
        enhanceGuide(document.querySelector('.guide-layout > main, .service-sheet, .parts-page'));
    });
}

// Both the local preview and the public site count as internal destinations.
function prepareGuideLinks(container) {
    for (const link of container.querySelectorAll('a[href]:not(.photo, [download])')) {
        const web = link.protocol === 'https:' || link.protocol === 'http:';
        const internal = link.origin === location.origin || link.hostname === 'sirdanieliii.ca'
            || link.hostname.endsWith('.sirdanieliii.ca');
        if (web && !internal) {
            link.target = '_blank';
            link.relList.add('noopener');
        } else {
            link.removeAttribute('target');
        }
    }
}

// Inline a table from the guide's own folder. The ordinary link still works offline
// with a local copy of the guide, or when JavaScript is disabled.
async function loadGuideTable(link) {
    const file = link.getAttribute('href');
    if (!/^[a-z0-9-]+\.html$/.test(file)) return;
    try {
        const response = await fetch(link.href, {mode: 'same-origin', redirect: 'error'});
        if (!response.ok) return;
        const source = new DOMParser().parseFromString(await response.text(), 'text/html');
        const table = source.querySelector('table');
        if (table) {
            prepareGuideLinks(table);
            link.replaceWith(table);
        }
    } catch {
        // Keep the link to the saved file if the table could not load.
    }
}

// An ISO date inside <time> is readable even without JavaScript.
function formatGuideDate(time) {
    if (!time) return;
    const iso = time.dateTime || time.textContent.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return;
    const date = new Date(iso);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) return;
    const options = {month: 'long', year: 'numeric', timeZone: 'UTC'};
    time.dateTime = iso;
    time.textContent = date.toLocaleDateString('en-CA', options);
    time.title = 'Last updated ' + date.toLocaleDateString('en-CA', {...options, day: 'numeric'});
}

// A cached article can be opened more than once. Its controls live with its own DOM.
const enhanced = new WeakSet();
function enhanceGuide(main) {
    if (!main || enhanced.has(main)) return;
    enhanced.add(main);
    formatGuideDate(main.querySelector(':scope > header .byline time'));
    prepareGuideLinks(main);

    const dialog = main.querySelector('dialog[data-service-map]');
    const link = dialog?.closest('figure')?.querySelector('a.ai-explore');
    if (link && !enhanced.has(dialog)) {
        // The full-size diagram can mount before the surrounding page finishes loading.
        enhanced.add(dialog);
        const url = link.href;
        void import('/guides/_shared/service-map.js')
            .then(({mountServiceMap}) => mountServiceMap(main, dialog, link, url))
            .catch(() => { /* Both links still open the standalone map. */ });
    }

    for (const link of main.querySelectorAll('a[data-guide-table]')) {
        void loadGuideTable(link);
    }

    for (const item of main.querySelectorAll('.ingredients li')) {
        const label = document.createElement('label');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        label.append(checkbox, ...item.childNodes);
        item.append(label);
    }
}
document.addEventListener('guide:mount', event => enhanceGuide(event.target));
