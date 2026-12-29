// PCPartPicker exports one row per purchase (including a whole RAM kit).
// Keep cents and individual prices, even when the same model was bought twice.
function cents(text) {
    const price = text.replaceAll(',', '').match(/(?:\$ *|^)(\d+)(?:\.(\d{1,2}))?(?![\d.])/);
    return price ? Number(price[1]) * 100 + Number((price[2] ?? '').padEnd(2, '0')) : null;
}

function identify(type, name) {
    // Standard exports use "Storage", "Video Card" and "Custom" as well as
    // the more specific component names in the saved lists.
    const label = type.toLowerCase();
    if (/cpu cooler|case fan|cooling/.test(label)) return 'cooler';
    if (/^cpu$|processor/.test(label)) return 'cpu';
    if (/motherboard/.test(label)) return 'board';
    if (/^memory$|^ram$/.test(label)) return 'ram';
    if (/video card|graphics card|^gpu$/.test(label)) return 'gpu';
    if (/power supply|^psu$/.test(label)) return 'psu';
    if (label === 'case') return 'case';
    const description = type + ' ' + name;
    if (/\bswitch\b/i.test(description)) return 'switch';
    if (/\b(network|ethernet|nic|gbe)\b/i.test(description)) return 'nic';
    // A custom SATA card can list all the drives it supports in its title.
    if (/\bsata\b.*\b(card|controller)\b/i.test(description)) return 'sata';
    if (/\b(optical drive|dvd|blu-ray)\b/i.test(description)) return 'optical';
    if (/\b(ssd|nvme|solid state drive)\b/i.test(description)) return 'ssd';
    if (/\b(hdd|hard (disk|drive)|rpm)\b/i.test(description)) return 'hdd';
    return label === 'storage' ? 'storage' : 'other';
}

export function modelKey(name) {
    return name.toLowerCase().replaceAll('×', 'x').replaceAll('+', 'plus').replace(/[^a-z0-9]/g, '');
}

export function parseParts(table) {
    const models = new Map();
    let listedTotal = null;
    for (const row of table.rows) {
        if (row.closest('thead')) continue;
        const cells = Array.from(row.cells, cell => cell.textContent.replace(/\s+/g, ' ').trim());
        const [type, name, price] = cells;
        // Exports can put a two- or three-cell total and credits inside tbody.
        if (/^total\b/i.test(cells.at(-2))) {
            listedTotal = cents(cells.at(-1));
            continue;
        }
        if (!type || !name || price === undefined || /^(type|component)$/i.test(type)) continue;
        const href = row.cells[1].querySelector('a[href]')?.getAttribute('href');
        const url = /^https?:\/\/(?:[\w-]+\.)?pcpartpicker\.com\/product\//i.test(href) ? href : null;
        const key = url ? new URL(url).pathname.split('/')[2] : modelKey(name);
        if (!models.has(key)) {
            models.set(key, {name, type, url, kind: identify(type, name), prices: [], quantity: 0, cost: 0});
        }
        const part = models.get(key);
        const amount = cents(price);
        part.quantity++;
        part.prices.push(amount);
        part.cost = part.cost === null || amount === null ? null : part.cost + amount;
    }
    const parts = [...models.values()];
    const total = costOf(parts);
    let warning = '';
    if (total === null) warning = 'Some prices are missing. Totals that depend on them are unavailable.';
    else if (listedTotal !== null && total !== listedTotal) {
        warning = 'The saved total differs from the item prices. This breakdown uses the individual prices.';
    }
    return {parts, warning};
}

export function costOf(parts) {
    if (parts.some(part => part.cost === null)) return null;
    return parts.reduce((sum, part) => sum + part.cost, 0);
}

export function capacityGB(name) {
    const match = name.match(/(\d+(?:\.\d+)?)\s*(TB|GB)\b/i);
    if (!match) return null;
    return Number(match[1]) * (match[2].toLowerCase() === 'tb' ? 1000 : 1);
}

export function capacityLabel(part) {
    const gb = capacityGB(part.name);
    if (!gb) return '';
    return gb >= 1000 ? gb / 1000 + ' TB' : gb + ' GB';
}

function networkSpeed(name) {
    const speeds = Array.from(name.matchAll(/(\d+(?:\.\d+)?)\s*([gm])(?:bit|bps|be|b\/s|igabit|\b)/gi),
        ([, value, unit]) => Number(value) / (unit.toLowerCase() === 'm' ? 1000 : 1));
    return speeds.length ? Math.max(...speeds) : /\bgigabit\b/i.test(name) ? 1 : null;
}

function sumSpec(parts, parse) {
    const values = parts.map(part => parse(part.name) * part.quantity);
    return values.length && values.every(Boolean) ? values.reduce((a, b) => a + b) : null;
}

export function summarize(parts) {
    const of = kind => parts.filter(part => part.kind === kind);
    const hdds = of('hdd');
    const hddGB = sumSpec(hdds, capacityGB);
    const ram = of('ram');
    const adapters = of('nic');
    // Only read an explicit Ethernet rating from the board when there is no add-in card.
    const onboard = !adapters.length && of('board')[0]?.name.match(/\b(\d+(?:\.\d+)?)\s*GbE\b/i);
    const drives = hdds.map(part => part.quantity + ' × ' + (capacityLabel(part) || part.name));
    return {
        parts, total: costOf(parts),
        cores: sumSpec(of('cpu'), name => Number(name.match(/(\d+)[ -]cores?\b/i)?.[1])),
        ramGB: sumSpec(ram, capacityGB),
        memoryType: ram[0]?.name.match(/\bDDR\d+/i)?.[0],
        hddTB: hddGB && hddGB / 1000,
        drives: drives.join(' + '),
        driveCount: hdds.reduce((n, part) => n + part.quantity, 0),
        onboardNetwork: Boolean(onboard),
        gbps: onboard ? Number(onboard[1]) : Math.max(...adapters.map(part => networkSpeed(part.name)), 0) || null,
    };
}

// Separate the model from the specifications without maintaining a list of SKUs.
// A new product with an unfamiliar title simply keeps its full name.
const splitAt = {
    cpu: /\s+(?=\d+(?:\.\d+)?\s*GHz|\d+-Core)/i,
    cooler: /\s+(?=\d+(?:\.\d+)?\s*CFM|Liquid CPU Cooler)/i,
    board: /\s+(?=(?:Micro |Mini |E)?(?:ATX|ITX)\b)/i,
    ram: /\s+(?=\d+\s*GB\b)/i,
    hdd: /\s+(?=\d+(?:\.\d+)?\s*[GT]B\b)/i,
    ssd: /\s+(?=\d+(?:\.\d+)?\s*[GT]B\b)/i,
    gpu: /\s+(?=\d+\s*GB\b)/i,
    psu: /\s+(?=\d+\s*W\b)/i,
    case: /\s+(?=(?:Micro |Mini |E)?(?:ATX|ITX)\b)/i,
    optical: /\s+(?=DVD|Blu-ray)/i,
    nic: /, /, switch: /, /, sata: /, /,
};

export function describe(part) {
    const {kind, name, type} = part;
    const index = splitAt[kind] ? name.search(splitAt[kind]) : -1;
    const model = index > 0 ? name.slice(0, index) : name;
    const spec = index > 0 ? name.slice(index).replace(/^[, ]+/, '') : type;
    return {model, spec};
}
