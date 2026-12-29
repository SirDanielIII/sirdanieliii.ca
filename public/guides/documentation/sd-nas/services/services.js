import {linkDiagram} from '../diagram-links.js';

const {compare} = new Intl.Collator('en-CA', {sensitivity: 'base'});

// Build the alphabetical index on the first search. Keep the original groups intact for printing.
function indexServices(groups) {
    const entries = groups.flatMap(({body, name}) => [...body.rows].slice(1).map(row => ({
        name: row.querySelector('h4').textContent,
        text: (name + ' ' + row.textContent).toLowerCase().replace(/\s+/g, ' '),
        row: row.cloneNode(true),
    })));

    const body = document.createElement('tbody');
    body.className = 'matches';
    entries.sort((a, b) => compare(a.name, b.name));
    body.append(...entries.map(entry => entry.row));
    return {body, entries};
}

// The companion page is a complete, readable table before the controls load.
export function enableServices(desktop) {
    const bar = desktop.querySelector('.bar');
    const title = bar.querySelector('h3');
    const search = bar.querySelector('input');
    const results = desktop.querySelector('.results');
    const table = results.querySelector('table');
    const empty = results.querySelector('.empty');
    const categories = desktop.querySelector('.categories');
    const ai = results.querySelector('.ai-result');
    const aiTitle = ai.textContent.toLowerCase();
    const groups = [...table.tBodies].map(body => {
        const heading = body.querySelector('th[scope="rowgroup"]');
        const name = heading.textContent.trim();
        const button = document.createElement('button');
        button.type = 'button';
        button.append(heading.querySelector('img').cloneNode(), name);
        categories.append(button);
        const key = body.dataset.view || name.toLowerCase().replace(/\s+/g, '-');
        return {body, button, name, key};
    });

    let current = groups[0];
    let index;
    let lastTerm = '';

    function display() {
        const term = search.value.toLowerCase().trim();
        if (term && term === lastTerm) return;
        if (!term || !lastTerm) {
            title.textContent = term ? 'Search results' : current.name;
            for (const group of groups) {
                const active = !term && group === current;
                group.button.setAttribute('aria-pressed', String(active));
                group.body.hidden = !active;
            }
        }
        if (term) {
            index ??= indexServices(groups);
            if (!lastTerm) table.append(index.body);
            ai.hidden = !aiTitle.includes(term);
            let found = !ai.hidden;
            for (const {row, text} of index.entries) {
                const match = text.includes(term);
                if (row.hidden === match) row.hidden = !match;
                if (match) found = true;
            }
            empty.hidden = found;
        } else if (lastTerm) {
            index.body.remove();
            ai.hidden = true;
            empty.hidden = true;
        }
        lastTerm = term;
        results.scrollTop = 0;
    }

    const publish = linkDiagram(desktop, 'services', () => {
        return lastTerm ? {search: search.value.trim()} : {category: current.key};
    }, ({category, search: query = ''}) => {
        current = groups.find(group => group.key === category) ?? groups[0];
        search.value = query;
        display();
    });
    for (const group of groups) {
        group.button.addEventListener('click', () => {
            current = group;
            search.value = '';
            display();
            publish();
        });
    }
    search.addEventListener('input', () => {
        display();
        publish();
    });
    results.setAttribute('aria-live', 'polite');
    bar.hidden = false;
    desktop.classList.add('interactive');
    display();
}
