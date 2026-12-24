// The article, standalone setup and overview dialog share the same panels.
export function setupPanels(setup, hash = location.hash.slice(1)) {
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

const standalone = document.querySelector('.service-sheet > .lc-setup');
if (standalone) setupPanels(standalone);
