import {capacityLabel, costOf, describe, modelKey, parseParts, summarize} from './pcpartpicker-data.js';
import {linkDiagram} from '../diagram-links.js';
import {enableToggle, loadCompanion} from '../../../_shared/article.js';

const categories = [
    {key: 'storage', label: 'Storage', short: 'Storage', icon: 'drive', colour: 'cyan', kinds: ['hdd', 'ssd', 'sata', 'optical', 'storage']},
    {key: 'compute', label: 'Processing & memory', short: 'Compute', icon: 'cpu', colour: 'violet', kinds: ['cpu', 'board', 'ram', 'gpu']},
    {key: 'case', label: 'Case, cooling & power', short: 'Case & power', icon: 'case', colour: 'gold', kinds: ['case', 'cooler', 'psu']},
    {key: 'network', label: 'Networking', short: 'Networking', icon: 'network', colour: 'pink', kinds: ['nic', 'switch']},
    {key: 'other', label: 'Other hardware', short: 'Other', icon: 'case', colour: 'muted', kinds: ['other']},
];

const paths = {
    cpu: 'M5 5h14v14H5z M9 9h6v6H9z M9 2v3 M15 2v3 M9 19v3 M15 19v3 M2 9h3 M2 15h3 M19 9h3 M19 15h3',
    ram: 'M2 5h20v12h-3v2h-3v-2H8v2H5v-2H2z M5 8h3v5H5z M10.5 8h3v5h-3z M16 8h3v5h-3z',
    drive: 'M4 4h16l2 7v8H2v-8z M2 11h20 M6 15h1 M10 15h1 M16 15h2',
    network: 'M8 3h8v6H8z M12 9v4 M5 17v-4h14v4 M2 17h6v5H2z M16 17h6v5h-6z',
    case: 'M5 2h14v20H5z M8 5h8 M8 8h8 M15 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
};

const currency = new Intl.NumberFormat('en-CA', {style: 'currency', currency: 'CAD'});
const money = cents => cents === null ? 'Unavailable' : currency.format(cents / 100);
const percent = (amount, total) => (amount / total * 100).toFixed(1) + '%';
const count = (n, label) => n + ' ' + label + (n === 1 ? '' : 's');
const value = (number, unit) => number ? number + ' ' + unit : 'N/A';
const join = words => words.filter(Boolean).join(' · ');

function add(parent, tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    parent.append(node);
    return node;
}

function icon(parent, name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', paths[name]);
    svg.append(path);
    parent.append(svg);
}

function groupParts(parts, category) {
    return category.kinds.flatMap(kind => parts.filter(part => part.kind === kind));
}

function buildInfo(parts) {
    const info = summarize(parts);
    info.groups = categories.map(category => {
        const members = groupParts(parts, category);
        return {...category, members, cost: costOf(members)};
    }).filter(group => group.members.length);
    info.model = kind => parts.filter(p => p.kind === kind).map(p => describe(p).model).join(', ');
    return info;
}

function headline(panel, info) {
    const stats = add(panel, 'div', 'parts-stats');
    const specs = [
        ['cpu', info.cores ? count(info.cores, 'core') : 'N/A', info.model('cpu') || 'Processor'],
        ['ram', value(info.ramGB, 'GB'), info.memoryType ? info.memoryType + ' memory' : 'Memory'],
        ['drive', value(info.hddTB, 'TB'), 'Raw HDD capacity'],
        ['network', value(info.gbps, 'GbE'), info.onboardNetwork ? 'Onboard Ethernet' : 'Networking'],
    ];
    for (const [name, stat, label] of specs) {
        const tile = add(stats, 'div');
        icon(tile, name);
        add(tile, 'strong', '', stat);
        add(tile, 'small', '', label);
    }
}

function chart(parent, info, showLegend = true) {
    if (!info.total) return;
    const bar = add(parent, 'div', 'parts-bar');
    bar.setAttribute('aria-hidden', 'true');
    const legend = showLegend && add(parent, 'div', 'parts-legend');
    for (const group of info.groups) {
        const share = percent(group.cost, info.total);
        if (group.cost) {
            const segment = add(bar, 'span', group.colour);
            segment.style.flexGrow = group.cost;
            segment.title = join([group.label, money(group.cost), share]);
        }
        if (legend) {
            const key = add(legend, 'span', 'parts-key ' + group.colour, group.short);
            add(key, 'small', '', share);
        }
    }
}

function groupHint(group, info) {
    const {model, driveCount, ramGB, gbps} = info;
    if (driveCount && group.kinds.includes('hdd')) {
        const ssds = group.members.filter(part => part.kind === 'ssd').map(part =>
            [capacityLabel(part), /nvme/i.test(part.name) ? 'NVMe' : 'SSD'].filter(Boolean).join(' '));
        return join([count(driveCount, 'hard drive'), ...ssds]);
    }
    if (group.kinds.includes('cpu')) return join([model('cpu'), ramGB && value(ramGB, 'GB RAM'), model('gpu')]);
    if (group.kinds.includes('nic')) return join([gbps && !info.onboardNetwork ? value(gbps, 'GbE adapter') : model('nic'), model('switch')]);
    return join(group.members.map(part => {
        if (part.kind === 'psu') return part.name.match(/\d+\s*W\b/i)?.[0] || describe(part).model;
        return describe(part).model;
    }));
}

function lineItem(body, part) {
    const row = add(body, 'tr');
    add(row, 'td', 'parts-qty', part.quantity + '×');
    const cell = add(row, 'th');
    cell.scope = 'row';
    const {model, spec} = describe(part);
    const name = add(cell, part.url ? 'a' : 'span', '', model);
    if (part.url) name.href = part.url;
    add(cell, 'small', '', spec);
    const amount = add(row, 'td', 'parts-amount', money(part.cost));
    if (part.quantity > 1) {
        const prices = new Set(part.prices);
        add(amount, 'small', '', prices.size === 1 ? money(part.prices[0]) + ' each' : part.prices.map(money).join(' + '));
    }
}

function breakdown(parent, info) {
    const heading = add(parent, 'div', 'parts-heading');
    add(heading, 'h3', '', 'Hardware breakdown');
    const toggle = add(heading, 'button', '', 'Expand all');
    const groups = info.groups.map(group => {
        const details = add(parent, 'details', 'diagram-notes ' + group.colour);
        details.dataset.group = group.key;
        const summary = add(details, 'summary');
        icon(summary, group.icon);
        const text = add(summary, 'span', 'parts-name', group.label);
        add(text, 'small', '', groupHint(group, info));
        const amount = add(summary, 'span', 'parts-amount', money(group.cost));
        if (info.total) add(amount, 'small', '', percent(group.cost, info.total));
        const table = add(details, 'table');
        table.setAttribute('aria-label', group.label + ' parts and prices in CAD');
        const body = add(table, 'tbody');
        for (const part of group.members) lineItem(body, part);
        return details;
    });
    enableToggle(toggle, groups);
}

function buildPanel(panel, source, original) {
    const {parts, warning} = source;
    const info = buildInfo(parts);
    headline(panel, info);
    const price = add(panel, 'div', 'parts-price');
    const total = add(price, 'div');
    add(total, 'small', '', original ? 'Original build cost' : 'Total paid');
    const amount = add(total, 'strong', '', money(info.total));
    if (info.total !== null) add(amount, 'span', 'parts-currency', ' CAD');
    add(price, 'small', '', 'Prices in CAD before shipping and taxes unless noted.');
    if (warning) add(panel, 'p', 'parts-note', warning);
    chart(panel, info);
    breakdown(panel, info);
}

function comparisonTable(parent, title, originalLabel, costs = false) {
    add(parent, 'h3', '', title);
    const table = add(parent, 'table', 'parts-comparison' + (costs ? ' parts-costs' : ''));
    table.setAttribute('aria-label', title);
    const head = add(add(table, 'thead'), 'tr');
    for (const label of [costs ? 'Category' : 'Component', originalLabel, 'Current']) {
        add(head, 'th', '', label).scope = 'col';
    }
    const body = add(table, 'tbody');
    return (label, first, second, colour = '') => {
        const row = add(body, 'tr');
        const key = add(row, 'th');
        key.scope = 'row';
        add(key, 'span', colour && 'parts-key ' + colour, label);
        for (const item of [first, second]) {
            const [text, subtitle] = Array.isArray(item) ? item : [item];
            const cell = add(row, 'td', '', text || 'N/A');
            if (subtitle) add(cell, 'small', '', subtitle);
        }
    };
}

function compare(panel, original, current, date) {
    const [before, after] = [original, current].map(build => buildInfo(build.parts.filter(p => p.kind !== 'switch')));
    add(panel, 'p', 'parts-caption', 'Both totals exclude external switches. Prices in CAD before shipping and taxes unless noted.');
    const totals = add(panel, 'div', 'parts-pair');
    for (const [label, info] of [['Original build', before], ['Current server', after]]) {
        const card = add(totals, 'div');
        add(card, 'small', '', label);
        add(card, 'strong', '', money(info.total));
        chart(card, info, false);
    }
    const ratios = add(panel, 'div', 'parts-ratios');
    for (const [key, label] of [['hddTB', 'Raw HDD capacity'], ['ramGB', 'Memory'], ['gbps', 'Network speed']]) {
        if (!before[key] || !after[key]) continue;
        const tile = add(ratios, 'div');
        add(tile, 'strong', '', (after[key] / before[key]).toLocaleString('en-CA', {maximumFractionDigits: 2}) + '×');
        add(tile, 'small', '', label);
    }
    const row = comparisonTable(panel, 'How the hardware evolved', date);
    const metrics = [
        ['Processor', info => [info.model('cpu'), value(info.cores, 'cores')]],
        ['Memory', info => [value(info.ramGB, 'GB'), info.model('ram')]],
        ['Hard drives', info => [value(info.hddTB, 'TB raw'), info.drives]],
        ['Graphics', info => [info.model('gpu'), info.parts.filter(p => p.kind === 'gpu').map(capacityLabel).join(' + ')]],
        ['Network', info => [value(info.gbps, 'GbE'), info.onboardNetwork ? 'Built into the motherboard' : info.model('nic')]],
        ['Motherboard', info => info.model('board')],
        ['CPU cooler', info => info.model('cooler')],
    ];
    for (const [label, metric] of metrics) row(label, metric(before), metric(after));

    const shared = after.parts.filter(p => before.parts.some(old =>
        old.quantity === p.quantity && ((old.url && old.url === p.url) || modelKey(old.name) === modelKey(p.name))));
    if (shared.length) {
        add(panel, 'h3', '', 'What stayed the same?');
        const list = add(panel, 'ul', 'parts-shared');
        for (const part of shared) add(list, 'li', '', part.name);
    }
    const cost = comparisonTable(panel, 'Cost by category', date, true);
    for (const group of categories) {
        const first = groupParts(before.parts, group);
        const second = groupParts(after.parts, group);
        if (first.length || second.length) cost(group.short, money(costOf(first)), money(costOf(second)), group.colour);
    }
    cost('Total (CAD)', money(before.total), money(after.total));
    if (before.total === null || after.total === null) return;
    const diff = after.total - before.total;
    const note = add(panel, 'p', 'parts-note');
    if (diff === 0) {
        note.textContent = 'Both builds cost the same.';
        return;
    }
    note.append('The parts in my current server cost ');
    add(note, 'strong', '', money(Math.abs(diff)) + (diff > 0 ? ' more' : ' less'));
    note.append(' than those in my original build.');
}

function showHardware(target, current, original) {
    const sources = target.querySelector('.parts-sources');
    const labels = Array.from(sources.querySelectorAll('a'), link => link.textContent.trim());
    const note = target.querySelector('.parts-caption');
    const date = note?.querySelector('time')?.textContent.trim() || labels[1];
    const content = document.createDocumentFragment();
    const controls = add(content, 'div', 'parts-views');
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', 'Build history');
    const views = [...labels, 'Compare builds'].map((label, index) => {
        const button = add(controls, 'button', '', label);
        const panel = add(content, 'div', 'parts-panel');
        panel.setAttribute('role', 'region');
        panel.setAttribute('aria-label', label);
        button.addEventListener('click', () => {
            select(panel);
            publish();
        });
        return {button, panel, key: ['current', 'original', 'compare'][index]};
    });

    function select(active) {
        for (const {button, panel} of views) {
            button.setAttribute('aria-pressed', String(panel === active));
            panel.hidden = panel !== active;
        }
    }

    const [today, archive, comparison] = views.map(view => view.panel);
    buildPanel(today, current, false);
    if (note) archive.append(note);
    buildPanel(archive, original, true);
    compare(comparison, original, current, date);
    for (const panel of [today, comparison]) {
        add(panel, 'p', 'parts-caption', 'I bought the ARCTIC Liquid Freezer III Pro in the US, so the price shown for the CPU cooler includes sales tax and shipping.');
    }
    select(today);
    sources.replaceWith(controls);
    target.append(content);
    const publish = linkDiagram(target, 'hardware', () => {
        const {key, panel} = views.find(view => !view.panel.hidden);
        const groups = [...panel.querySelectorAll('details[data-group]')];
        const open = groups.filter(group => group.open);
        if (!open.length) return {build: key};
        return {build: key, open: open.length === groups.length ? 'all' : open.map(group => group.dataset.group).join(' ')};
    }, ({build, open = ''}) => {
        const panel = views.find(view => view.key === build)?.panel ?? today;
        select(panel);
        const names = open.split(' ');
        for (const group of panel.querySelectorAll('details[data-group]')) {
            group.open = open === 'all' || names.includes(group.dataset.group);
        }
    });
    target.addEventListener('toggle', event => {
        if (event.target.matches('details[data-group]')) publish();
    }, true);
}

// Both the article and the standalone diagram read exports beside the diagram.
export async function enhanceHardware(main, target, base, prepareLinks) {
    const file = target.getAttribute('href');
    const diagram = file ? await loadCompanion(file, base, '.parts') : target;
    if (!diagram) return;
    const page = file ? new URL(file, base) : base;
    const sources = diagram.querySelectorAll('.parts-sources a');
    const [current, original] = await Promise.all(Array.from(sources, async link => {
        const table = await loadCompanion(link.getAttribute('href'), page, 'table.pcpp-part-list');
        if (table) return parseParts(table);
    }));
    if (current?.parts.length && original?.parts.length) {
        showHardware(diagram, current, original);
        if (file) target.replaceWith(diagram);
        prepareLinks(diagram);
    }
    if (main.querySelector('.pool-members')) {
        const {showStorage} = await import('../storage.js');
        showStorage(main, current?.parts);
    }
}
