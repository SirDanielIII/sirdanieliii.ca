import {enableToggle, loadCompanion} from '../../_shared/article.js';

// The article, standalone setup and overview dialog share the same panels.
function setupPanels(setup, hash = location.hash.slice(1)) {
    const source = setup.querySelector('.ai-features');
    const columns = setup.querySelector('.lc-columns');
    const template = setup.querySelector('.lc-detail');
    let linked;

    source.querySelectorAll('.ai-service-group').forEach((group, index) => {
        const panel = columns.children[index];
        const heading = panel.querySelector('h4');
        panel.setAttribute('aria-label', heading.textContent.trim());
        const menu = document.createElement('div');
        menu.className = 'lc-menu';
        const list = document.createElement('div');
        list.className = 'lc-list';
        menu.append(heading, list);
        panel.append(menu);

        for (const label of group.querySelectorAll('label')) {
            const info = label.nextElementSibling;
            const button = document.createElement('button');
            button.type = 'button';
            button.id = label.id;
            button.append(...label.querySelectorAll('svg, span, small'));
            list.append(button);

            const page = template.content.firstElementChild.cloneNode(true);
            page.id = info.id;
            const title = page.querySelector('h4');
            title.id = page.id + '-title';
            const icon = button.querySelector('svg').cloneNode(true);
            icon.removeAttribute('id');
            title.append(icon, button.querySelector('span').textContent);
            const [what, how] = info.querySelectorAll('p');
            page.querySelector('b').after(what);
            page.append(how);
            panel.append(page);

            const back = page.querySelector('button');
            back.setAttribute('aria-label', 'Back');
            back.setAttribute('aria-describedby', title.id);

            function showDetail() {
                menu.inert = true;
                page.hidden = false;
            }

            button.addEventListener('click', () => {
                showDetail();
                back.focus();
            });
            back.addEventListener('click', () => {
                page.hidden = true;
                menu.inert = false;
                button.focus();
            });
            if (hash === button.id || hash === page.id) {
                showDetail();
                linked = page;
            }
        }
    });
    source.remove();
    template.remove();
    setup.id = source.id;
    columns.hidden = false;

    const skill = hash && setup.querySelector('details#' + CSS.escape(hash));
    if (skill) {
        skill.open = true;
        linked = skill;
    }
    // The article inserts these targets after the initial fragment navigation.
    if (linked) requestAnimationFrame(() => linked.scrollIntoView());
    return setup;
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

async function embedDiagram(link, base) {
    const figure = await loadCompanion(link.getAttribute('href'), base, 'figure.ai-map');
    const flow = figure?.querySelector('.ai-flow');
    if (!flow) return;
    link.replaceWith(figure);
    link.removeAttribute('id');
    flow.append(link);
    if (location.hash === '#docker') figure.querySelector('#docker')?.scrollIntoView();
    return figure;
}

export async function enhanceArchitecture(main, target, base) {
    const inline = main.querySelector('a#features');
    const link = inline ?? main.querySelector('a.ai-explore');
    const standalone = target.matches('figure');
    if (standalone) {
        const groups = [...target.querySelectorAll('.ai-flow > details')];
        for (const group of groups) group.open = true;
        enableToggle(main.querySelector('nav button'), groups);
    }
    const [figure, source] = await Promise.all([
        standalone ? target : embedDiagram(target, base),
        link && loadCompanion(link.getAttribute('href'), base, '.lc-setup'),
    ]);
    if (!source) return;
    if (inline) inline.replaceWith(setupPanels(source.cloneNode(true)));
    if (figure) enableTools(figure, source);
}

const standalone = document.querySelector('.service-sheet > .lc-setup');
if (standalone) setupPanels(standalone);
