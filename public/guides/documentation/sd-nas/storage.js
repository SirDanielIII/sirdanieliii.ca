import {capacityLabel, describe, parseParts, summarize} from './pcpartpicker/pcpartpicker-data.js';

// PCPartPicker lists purchases, not ZFS membership. Only count the pairs named in the guide.
export function mirrorPairs(parts, products) {
    const drives = new Map();
    for (const part of parts) {
        if (part.kind !== 'hdd' || !part.url) continue;
        const product = new URL(part.url).pathname.split('/')[2];
        drives.set(product, {...part});
    }

    const pairs = [];
    for (const product of products) {
        const drive = drives.get(product);
        if (!drive || drive.quantity < 2) return null;
        const tb = summarize([{...drive, quantity: 1}]).hddTB;
        if (!tb) return null;
        const model = describe(drive).model.replace(/ NAS$/i, '');
        pairs.push({model, capacity: capacityLabel(drive), tb});
        drive.quantity -= 2;
    }
    return pairs;
}

// The comparison uses equal-sized example disks, independent of the mixed sizes in SD_NAS.
export function raidCapacities(count, tb) {
    return [
        ['RAID 0', count * tb],
        ['RAID 5', (count - 1) * tb],
        ['RAID 6', (count - 2) * tb],
        ['RAID 10', count / 2 * tb],
    ];
}

function showExample(example) {
    const count = Number(example.querySelector('[data-drives]').textContent);
    const tb = Number(example.querySelector('[data-tb]').textContent);
    if (count < 4 || count % 2 !== 0 || !(tb > 0)) return;
    const bars = example.querySelector('.raid-bars');
    for (const [level, capacity] of raidCapacities(count, tb)) {
        const label = document.createElement('span');
        label.textContent = level;
        const bar = document.createElement('span');
        bar.className = 'raid-bar';
        bar.style.setProperty('--available', capacity / (count * tb) * 100 + '%');
        const value = document.createElement('strong');
        value.textContent = capacity + ' TB';
        bars.append(label, bar, value);
    }
    example.hidden = false;
}

export function showStorage(main, table) {
    showExample(main.querySelector('.raid-example'));
    if (!table) return;
    const members = main.querySelector('.pool-members');
    const items = [...members.querySelectorAll('[data-product]')];
    const pairs = mirrorPairs(parseParts(table).parts, items.map(item => item.dataset.product));
    if (!pairs?.length) return;

    const figure = main.querySelector('.pool');
    const mirrors = figure.querySelector('.mirrors');
    const template = figure.querySelector('template');
    for (const [i, pair] of pairs.entries()) {
        const member = items[i];
        const mirror = template.content.firstElementChild.cloneNode(true);
        mirror.querySelector('code').textContent = member.dataset.mirror;
        mirror.querySelector('strong').textContent = pair.model;
        for (const label of mirror.querySelectorAll('text, span')) label.textContent = pair.capacity;
        mirrors.append(mirror);
    }
    if (pairs.length === 2) {
        mirrors.style.gridTemplateColumns = pairs.map(pair => 'minmax(38%, ' + pair.tb + 'fr)').join(' ');
    }

    const capacity = pairs.reduce((sum, pair) => sum + pair.tb, 0);
    const format = tb => tb.toLocaleString('en-CA', {maximumFractionDigits: 3}) + ' TB';
    const usable = format(capacity);
    const raw = format(capacity * 2);
    figure.querySelector('figcaption strong span').textContent = '≈ ' + usable;
    figure.querySelector('.pool-summary').textContent = raw + ' of raw storage capacity across ' + pairs.length * 2 +
        ' physical hard drives, providing approximately ' + usable + ' of mirrored storage before filesystem overhead.';
    main.querySelector('[data-pool-total]').textContent = ' (≈ ' + usable + ')';
    figure.hidden = false;
}
