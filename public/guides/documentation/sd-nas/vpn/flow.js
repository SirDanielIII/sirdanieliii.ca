// Use the visible SVG paths for animation too, so moving a device only requires editing vpn.html.
const SVG = 'http://www.w3.org/2000/svg';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function packet(file) {
    const shape = document.createElementNS(SVG, file ? 'rect' : 'circle');
    if (file) {
        shape.setAttribute('x', '-5');
        shape.setAttribute('y', '-5');
        shape.setAttribute('width', '10');
        shape.setAttribute('height', '10');
        shape.setAttribute('rx', '2');
    } else {
        shape.setAttribute('r', '6');
    }
    return shape;
}

// The first and last stretch of each arrow are straight. Continue along them
// under the boxes so packets emerge and disappear gradually at the edges.
function packetPosition(path, length, distance) {
    if (distance >= 0 && distance <= length) return path.getPointAtLength(distance);

    const edge = distance < 0 ? 0 : length;
    const end = path.getPointAtLength(edge);
    const inside = path.getPointAtLength(edge + (distance < 0 ? 1 : -1));
    const extra = Math.abs(distance - edge);
    return {
        x: end.x + (end.x - inside.x) * extra,
        y: end.y + (end.y - inside.y) * extra
    };
}

function trace(branch, layer, file) {
    // In vpn.html the shaft starts 1 unit from its source and stops 9 short of
    // the destination. Travel 8 more units inside each box to hide the full dot.
    const inset = 8;
    let length = 0;
    const segments = [...branch.querySelectorAll('path')].map(path => {
        const start = length + inset + 1;
        const size = path.getTotalLength();
        length = start + size + 9 + inset;
        return {path, start, size, end: length};
    });
    const packets = Array.from({length: file ? 4 : 1}, () => packet(file));
    layer.append(...packets);

    return progress => {
        const distance = progress * (length + 18 * (packets.length - 1));
        packets.forEach((shape, i) => {
            const position = distance - i * 18;
            const segment = position < 0 ? null : segments.find(s => position < s.end);
            shape.style.display = segment ? '' : 'none';
            if (!segment) return;
            const point = packetPosition(segment.path, segment.size, position - segment.start);
            shape.setAttribute('transform', 'translate(' + point.x + ' ' + point.y + ')');
        });
    };
}

export function createFlow(map) {
    const nodes = map.querySelectorAll('[data-node]');
    const routes = map.querySelectorAll('[data-route]');
    const layer = document.createElementNS(SVG, 'g');
    layer.classList.add('arp-packets');
    // SVG paints in document order. Place the packets above the arrows and below the devices.
    map.insertBefore(layer, nodes[0]);
    let traces = [];

    function show(step) {
        layer.replaceChildren();
        traces = [];
        const devices = step?.nodes.split(' ') ?? [];
        for (const node of nodes) {
            node.classList.toggle('arp-lit', devices.includes(node.dataset.node));
        }
        for (const route of routes) {
            const active = step?.path === route.dataset.route;
            route.classList.toggle('arp-trace', active);
            if (!active || step.phase === 'fail' || reducedMotion.matches) continue;

            // At br0 a broadcast reaches Ubuntu and the LAN in parallel.
            const branches = route.querySelectorAll(':scope > g');
            traces = [...(branches.length ? branches : [route])].map(branch =>
                trace(branch, layer, step.phase === 'file'));
        }
    }

    function move(fraction) {
        // Leave time to read the explanation once the packet arrives.
        const progress = Math.min(1, fraction / 0.84);
        for (const advance of traces) advance(progress);
    }

    return {show, move};
}
