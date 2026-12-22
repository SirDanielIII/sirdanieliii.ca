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

    // The article displays the original figure. The full-size diagram only needs the pop-up.
    const inline = main.querySelector('#' + source.id);
    inline?.replaceWith(source);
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
