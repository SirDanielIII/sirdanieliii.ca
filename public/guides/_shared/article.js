// Only pull markup from this guide's own folder. Leave the original links on failure.
async function load(file, base, selector) {
    if (file !== './' && !/^[a-z0-9-]+\.html$/.test(file)) return;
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

// Build the wide service view from the branches maintained in the article.
async function expandServices(main, target, base, prepareLinks) {
    const source = await load('./', base, 'figure.service-map');
    if (!source) return;
    const branches = [...source.querySelectorAll(':scope > details')];
    if (!branches.length) return;
    prepareLinks(source);
    const icon = source.querySelector('figcaption svg');
    if (icon) main.querySelector('h1').prepend(icon);
    const left = document.createElement('div');
    left.className = 'service-map';
    const right = left.cloneNode();
    const middle = Math.ceil(branches.length / 2);
    left.append(...branches.slice(0, middle));
    right.append(...branches.slice(middle));
    target.className = 'service-tree';
    target.replaceChildren(left, right);
    enableToggle(target, main.querySelector('nav button'), branches);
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

export async function enhanceArticle(main, base, prepareLinks) {
    const tasks = Array.from(main.querySelectorAll('a[data-guide-table]'), async link => {
        const table = await load(link.getAttribute('href'), base, 'table');
        if (table) {
            prepareLinks(table);
            link.replaceWith(table);
        }
    });
    const target = main.querySelector('[data-diagram]');
    if (target?.dataset.diagram === 'service-map') tasks.push(expandServices(main, target, base, prepareLinks));
    if (target?.dataset.diagram === 'architecture') tasks.push(enhanceArchitecture(main, target, base));
    await Promise.all(tasks);
}
