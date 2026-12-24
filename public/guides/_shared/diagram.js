import {setupPanels} from './service-map.js';

// Each link remains a usable fallback if its standalone page is unavailable.
async function load(link, base, selector) {
    try {
        const url = new URL(link.getAttribute('href'), base);
        const response = await fetch(url, {mode: 'same-origin', redirect: 'error'});
        if (!response.ok) return;
        const source = new DOMParser().parseFromString(await response.text(), 'text/html');
        return source.querySelector(selector);
    } catch {
        return;
    }
}

async function embedDiagram(link, base) {
    const figure = await load(link, base, 'figure.ai-map');
    if (!figure) return;
    link.replaceWith(figure);
    link.removeAttribute('id');
    figure.querySelector('.ai-flow').append(link);
    if (location.hash === '#docker') figure.querySelector('#docker').scrollIntoView();
    return figure;
}

function enableToggle(figure, toggle) {
    const branches = [...figure.querySelectorAll('.ai-flow > details')];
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

function enableTools(figure, setup) {
    const dialog = figure.querySelector('.ai-tools-dialog');
    if (!dialog.showModal) return;

    // The guide can show the inline setup and the dialog at the same time.
    // Keep fragment targets and exclusive Skills disclosures independent.
    for (const node of setup.querySelectorAll('[id]')) node.id = 'popup-' + node.id;
    for (const detail of setup.querySelectorAll('details[name]')) detail.name = 'popup-' + detail.name;

    function open(index) {
        const panels = setupPanels(setup.cloneNode(true), '');
        // Replace the previous view synchronously, even if its close event is still queued.
        dialog.replaceChildren(dialog.querySelector('form'), panels);
        dialog.showModal();
        dialog.scrollTop = 0;
        if (index !== undefined) {
            const group = panels.querySelectorAll('.lc-group')[index];
            group.tabIndex = -1;
            group.focus({preventScroll: true});
            group.scrollIntoView({block: 'nearest'});
        }
    }

    function makeButton(source, index) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = source.className;
        button.setAttribute('aria-haspopup', 'dialog');
        button.append(...source.childNodes);
        button.addEventListener('click', () => open(index));
        source.replaceWith(button);
    }

    const groups = setup.querySelectorAll('.ai-service-group, .lc-skills');
    figure.querySelectorAll('.ai-category').forEach((category, index) => {
        category.querySelector('strong span').textContent = groups[index].querySelectorAll('label, details').length;
        makeButton(category, index);
    });
    makeButton(figure.querySelector('a.ai-explore'));
}

export async function mountDiagram(main, target, base) {
    const inline = main.querySelector('a#features');
    const setup = load(inline ?? main.querySelector('a.ai-explore'), base, '.lc-setup');
    const standalone = target.matches('figure');
    if (standalone) enableToggle(target, main.querySelector('nav button'));
    const diagram = standalone ? target : embedDiagram(target, base);

    const source = await setup;
    if (!source) return;
    if (inline) inline.replaceWith(setupPanels(source.cloneNode(true)));
    const figure = await diagram;
    if (figure) enableTools(figure, source);
}
