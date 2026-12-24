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

// A cached article can be opened more than once. Its controls live with its own DOM.
const enhanced = new WeakSet();
function enhanceGuide(main) {
    if (!main || enhanced.has(main)) return;
    enhanced.add(main);
    prepareGuideLinks(main);

    if (main.querySelector('.ingredients')) {
        void import('./recipe.js').then(({enableChecklist}) => enableChecklist(main))
            .catch(() => { /* Ingredients remain a readable list. */ });
    }

    if (main.querySelector('[data-guide-table], [data-diagram]')) {
        // Resolve companion pages against this guide even if the reader navigates away.
        const base = document.baseURI;
        void import('./article.js').then(({enhanceArticle}) => enhanceArticle(main, base, prepareGuideLinks))
            .catch(() => { /* Standalone links remain usable without the enhancements. */ });
    }
}
document.addEventListener('guide:mount', event => enhanceGuide(event.target));
