// Keep the article and pop-up independently selectable, including their SVG and ARIA references.
function copyMap(source) {
    const copy = source.cloneNode(true);
    copy.removeAttribute('id');
    for (const node of copy.querySelectorAll('[id]')) node.id = 'popup-' + node.id;
    for (const icon of copy.querySelectorAll('use[href^="#"]')) {
        icon.setAttribute('href', '#popup-' + icon.getAttribute('href').slice(1));
    }
    for (const radio of copy.querySelectorAll('input[type="radio"]')) {
        radio.name = 'popup-' + radio.name;
        radio.setAttribute('aria-describedby', 'popup-' + radio.getAttribute('aria-describedby'));
    }
    return copy;
}

export async function mountServiceMap(main, dialog, link, url) {
    const response = await fetch(url, {mode: 'same-origin', redirect: 'error'});
    if (!response.ok) return;
    const page = new DOMParser().parseFromString(await response.text(), 'text/html');
    const source = page.getElementById(dialog.dataset.serviceMap);
    if (!source) return;

    // The article uses a separate copy for its panels. The full-size diagram only needs the pop-up.
    const inline = main.querySelector('#' + source.id);
    if (inline) {
        const setup = source.closest('.lc-setup');
        inline.replaceWith(setup ? setupPanels(setup.cloneNode(true)) : source);
    }
    if (!dialog.showModal) return;
    const tools = link.closest('.ai-tools');
    const map = inline ? copyMap(source) : source;
    dialog.append(map);
    function open() {
        dialog.showModal();
        dialog.scrollTop = 0;
    }

    const groups = map.querySelectorAll('.ai-service-group');
    tools.querySelectorAll('.ai-services, .ai-mcp').forEach((section, index) => {
        const group = groups[index];
        const labels = group.querySelectorAll('label');
        const summary = document.createElement('span');
        if (section.classList.contains('ai-mcp')) {
            const external = group.querySelectorAll('label[data-external]').length;
            summary.textContent = `${labels.length - external} local, ${external} external`;
        } else {
            summary.textContent = labels.length === 1 ? '1 service' : `${labels.length} services`;
        }

        const icons = document.createElement('div');
        icons.className = 'ai-shortcuts';
        for (const label of labels) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = label.className;
            button.title = label.querySelector('span').textContent;
            button.setAttribute('aria-label', 'Explore ' + button.title);
            button.setAttribute('aria-haspopup', 'dialog');
            const icon = label.querySelector('svg').cloneNode(true);
            icon.removeAttribute('id');
            button.append(icon);
            button.addEventListener('click', () => {
                label.querySelector('input').checked = true;
                open();
            });
            icons.append(button);
        }
        section.append(summary, icons);
    });

    // Keep the standalone link until the pop-up is ready.
    const button = document.createElement('button');
    button.type = 'button';
    button.className = link.className;
    button.setAttribute('aria-haspopup', 'dialog');
    button.append(...link.childNodes);
    button.addEventListener('click', open);
    link.replaceWith(button);
}

// Use the same descriptions for the guide and the standalone page. The overview
// keeps its original radio controls and shortcuts, without the Skills section.
function setupPanels(setup) {
    const source = setup.querySelector('.ai-features');
    const columns = setup.querySelector('.lc-columns');
    const template = setup.querySelector('.lc-detail');
    const hash = location.hash.slice(1);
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

const standalone = document.querySelector('.service-sheet > .lc-setup');
if (standalone) setupPanels(standalone);
