// Only load relative HTML files within the guide. Leave the original links on failure.
async function load(file, base, selector) {
    if (!/^(?:[a-z0-9-]+\/)*[a-z0-9-]+\.html$/.test(file)) return;
    try {
        const response = await fetch(new URL(file, base), {mode: 'same-origin', redirect: 'error'});
        if (!response.ok) return;
        const source = new DOMParser().parseFromString(await response.text(), 'text/html');
        return source.querySelector(selector);
    } catch {
        return;
    }
}

function enableToggle(figure, toggle, branches) {
    function updateButton() {
        toggle.textContent = branches.every(branch => branch.open) ? 'Collapse all' : 'Expand all';
    }
    function setOpen(open) {
        for (const branch of branches) branch.open = open;
        updateButton();
    }

    setOpen(true);
    figure.addEventListener('toggle', updateButton, true);
    toggle.addEventListener('click', () => setOpen(!branches.every(branch => branch.open)));
    toggle.hidden = false;
}

async function embedDiagram(link, base) {
    const figure = await load(link.getAttribute('href'), base, 'figure.ai-map');
    const flow = figure?.querySelector('.ai-flow');
    if (!flow) return;
    link.replaceWith(figure);
    link.removeAttribute('id');
    flow.append(link);
    if (location.hash === '#docker') figure.querySelector('#docker')?.scrollIntoView();
    return figure;
}

// Fetch the diagram, setup page and optional controls in parallel.
async function enhanceArchitecture(main, target, base) {
    const standalone = target.matches('figure');
    if (standalone) {
        enableToggle(target, main.querySelector('nav button'), [...target.querySelectorAll('.ai-flow > details')]);
    }
    const diagram = standalone ? target : embedDiagram(target, base);
    const inline = main.querySelector('a#features');
    const link = inline ?? main.querySelector('a.ai-explore');
    if (!link) return;
    const [source, {setupPanels, enableTools}] = await Promise.all([
        load(link.getAttribute('href'), base, '.lc-setup'),
        import('./service-map.js'),
    ]);
    if (!source) return;
    if (inline) inline.replaceWith(setupPanels(source.cloneNode(true)));
    const figure = await diagram;
    if (figure) enableTools(figure, source);
}

// Both the article and the standalone diagram read exports beside the diagram.
async function enhanceHardware(main, target, base, prepareLinks) {
    const file = target.getAttribute('href');
    const diagram = file ? await load(file, base, '.parts') : target;
    if (!diagram) return;
    const page = file ? new URL(file, base) : base;
    const sources = [...diagram.querySelectorAll('.parts-sources a')];
    const [{showHardware}, current, original] = await Promise.all([
        import('../documentation/sd-nas/pcpartpicker/pcpartpicker.js'),
        ...sources.map(link => load(link.getAttribute('href'), page, 'table.pcpp-part-list')),
    ]);
    if (current && original && showHardware(diagram, current, original)) {
        if (file) target.replaceWith(diagram);
        prepareLinks(diagram);
    }
    if (main.querySelector('.pool-members')) {
        const {showStorage} = await import('../documentation/sd-nas/storage.js');
        showStorage(main, current);
    }
}

async function enhanceVpn(target, base, prepareLinks) {
    const file = target.getAttribute('href');
    const [figure, {enableVpnTabs}] = await Promise.all([
        file ? load(file, base, 'figure.arp-wire') : target,
        import('../documentation/sd-nas/vpn/vpn.js'),
    ]);
    if (!figure) return;
    if (file) {
        prepareLinks(figure);
        target.replaceWith(figure);
    }
    enableVpnTabs(figure);
    if (file && location.hash === '#' + figure.id) figure.scrollIntoView();
}

export async function enhanceArticle(main, base, prepareLinks) {
    const tasks = Array.from(main.querySelectorAll('[data-guide-table]'), async target => {
        const file = target.getAttribute('href');
        const services = target.dataset.guideTable === 'services';
        const [panel, controls] = await Promise.all([
            file ? load(file, base, services ? '.nas-desktop' : 'table') : target,
            services ? import('../documentation/sd-nas/services/services.js') : null,
        ]);
        if (!panel) return;
        controls?.enableServices(panel);
        if (!file) return;
        prepareLinks(panel);
        target.replaceWith(panel);
        if (services && location.hash === '#service-map') panel.scrollIntoView();
    });
    for (const target of main.querySelectorAll('[data-diagram]')) {
        if (target.dataset.diagram === 'hardware') tasks.push(enhanceHardware(main, target, base, prepareLinks));
        if (target.dataset.diagram === 'architecture') tasks.push(enhanceArchitecture(main, target, base));
        if (target.dataset.diagram === 'vpn') tasks.push(enhanceVpn(target, base, prepareLinks));
    }
    await Promise.all(tasks);
}
