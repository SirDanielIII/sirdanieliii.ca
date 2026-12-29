// Only load relative HTML files within the guide. Leave the original links on failure.
export async function loadCompanion(file, base, selector) {
    if (!/^(?:[a-z0-9-]+\/)*[a-z0-9-]+\.html$/.test(file)) return;
    try {
        const response = await fetch(new URL(file, base), {mode: 'same-origin', redirect: 'error'});
        if (!response.ok) return;
        const source = new DOMParser().parseFromString(await response.text(), 'text/html');
        return source.querySelector(selector);
    } catch {
        // The original link stays available if a companion page cannot be read.
    }
}

// Keep an Expand all button in sync with individual <details> elements.
export function enableToggle(button, groups) {
    const allOpen = () => groups.every(group => group.open);
    const update = () => {
        button.textContent = allOpen() ? 'Collapse all' : 'Expand all';
    };
    for (const group of groups) group.addEventListener('toggle', update);
    button.addEventListener('click', () => {
        const open = !allOpen();
        for (const group of groups) group.open = open;
        update();
    });
    update();
    button.hidden = false;
}

// An article links to a companion page. On the standalone page the diagram is already present.
async function enhance(target, main, base, prepareLinks) {
    const kind = target.dataset.diagram ?? target.dataset.guideTable;
    if (kind === 'architecture') {
        const {enhanceArchitecture} = await import('../documentation/local-ai-infrastructure/service-map.js');
        return enhanceArchitecture(main, target, base);
    }
    if (kind === 'hardware') {
        const {enhanceHardware} = await import('../documentation/sd-nas/pcpartpicker/pcpartpicker.js');
        return enhanceHardware(main, target, base, prepareLinks);
    }

    let selector = 'table';
    let controls;
    if (kind === 'vpn') {
        selector = 'figure.arp-wire';
        controls = import('../documentation/sd-nas/vpn/vpn.js').then(module => module.enableVpnTabs);
    } else if (kind === 'services') {
        selector = '.nas-desktop';
        controls = import('../documentation/sd-nas/services/services.js').then(module => module.enableServices);
    } else if (!target.hasAttribute('data-guide-table')) return;

    const file = target.getAttribute('href');
    const [panel, enable] = await Promise.all([file ? loadCompanion(file, base, selector) : target, controls]);
    if (!panel) return;
    if (file) {
        prepareLinks(panel);
        target.replaceWith(panel);
    }
    enable?.(panel);
    if (file && target.id && location.hash === '#' + target.id) panel.scrollIntoView();
}

export function enhanceArticle(main, base, prepareLinks) {
    const targets = main.querySelectorAll('[data-guide-table], [data-diagram]');
    return Promise.all(Array.from(targets, target => enhance(target, main, base, prepareLinks)));
}
