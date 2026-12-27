// Use the same headings for tabs, the no-script page and the printed comparison.
export function enableVpnTabs(figure) {
    const panels = figure.querySelector('.arp-panels');
    const rows = [...panels.children];
    const tabs = document.createElement('div');
    tabs.className = 'arp-tabs';
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'SoftEther Local Bridge setup');

    function select(index) {
        rows.forEach((row, i) => {
            const selected = i === index;
            tabs.children[i].setAttribute('aria-selected', String(selected));
            tabs.children[i].tabIndex = selected ? 0 : -1;
            row.hidden = !selected;
        });
    }

    rows.forEach((row, index) => {
        const tab = document.createElement('button');
        tab.type = 'button';
        tab.id = row.id + '-tab';
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-controls', row.id);
        tab.append(...row.querySelector('h4').cloneNode(true).childNodes);
        tab.addEventListener('click', () => select(index));
        tab.addEventListener('keydown', event => {
            let next;
            switch (event.key) {
                case 'Home': next = 0; break;
                case 'End': next = rows.length - 1; break;
                case 'ArrowLeft': next = (index + rows.length - 1) % rows.length; break;
                case 'ArrowRight': next = (index + 1) % rows.length; break;
                default: return;
            }
            event.preventDefault();
            select(next);
            tabs.children[next].focus();
        });
        tabs.append(tab);
        row.setAttribute('role', 'tabpanel');
        row.setAttribute('aria-labelledby', tab.id);
        row.tabIndex = 0;
    });

    select(0);
    panels.before(tabs);
}
