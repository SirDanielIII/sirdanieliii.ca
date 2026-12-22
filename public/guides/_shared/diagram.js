// Keep the full view in sync with the figure embedded in the guide.
const container = document.getElementById('branches');
const toggle = document.querySelector('.service-sheet nav button');

function splitTree(figure, branches) {
    // Splitting by index keeps the same reading order when the columns stack.
    const split = Math.ceil(branches.length / 2);
    const columns = [branches.slice(0, split), branches.slice(split)].map(group => {
        const column = document.createElement('div');
        column.className = 'service-map';
        column.append(...group);
        return column;
    });
    document.querySelector('.service-sheet h1').prepend(figure.querySelector('figcaption svg'));
    container.className = 'service-tree';
    container.replaceChildren(...columns);
}

try {
    container.textContent = 'Loading the diagram…';
    const response = await fetch('./index.html', {mode: 'same-origin'});
    if (!response.ok) throw new Error('Guide unavailable');
    const guide = new DOMParser().parseFromString(await response.text(), 'text/html');
    const diagram = guide.getElementById(container.dataset.diagram);
    const branches = [...diagram.querySelectorAll('details')];
    if (!branches.length) throw new Error('Empty diagram');

    // Fragment links in the figure refer to sections in the parent article.
    diagram.querySelector('[data-expand-diagram]')?.remove();
    for (const link of diagram.querySelectorAll('a[href^="#"]')) {
        link.setAttribute('href', './' + link.getAttribute('href'));
    }
    if (diagram.classList.contains('service-map')) splitTree(diagram, branches);
    else container.replaceChildren(diagram);

    function updateButton() {
        toggle.textContent = branches.every(branch => branch.open) ? 'Collapse all' : 'Expand all';
    }
    function setOpen(open) {
        for (const branch of branches) branch.open = open;
        updateButton();
    }

    setOpen(true);
    container.dispatchEvent(new Event('guide:mount', {bubbles: true}));
    container.addEventListener('toggle', updateButton, true);
    toggle.addEventListener('click', () => setOpen(!branches.every(branch => branch.open)));
    toggle.hidden = false;
} catch {
    container.textContent = 'The diagram couldn’t load. Use the link above to view it in the guide.';
}
