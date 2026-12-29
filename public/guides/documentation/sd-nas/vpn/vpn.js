import {createFlow} from './flow.js';
import {linkDiagram} from '../diagram-links.js';

// The reader's speed selection multiplies this pace for all three walkthroughs.
const BASE_SPEED = 1.5;
const overview = -1;

function button(label, action) {
    const control = document.createElement('button');
    control.type = 'button';
    control.textContent = label;
    control.addEventListener('click', action);
    return control;
}

// Use the legend for stage labels and icons, and the captions for the step buttons.
function preparePanel(row, legend, selectStep) {
    const header = row.querySelector('.arp-header span');
    const overviewLabel = header.textContent;
    const reset = row.querySelector('.arp-overview');
    const summary = row.querySelector('.arp-summary');
    const shortcuts = row.querySelector('.arp-stages');
    const flow = createFlow(row.querySelector('.arp-map'));
    reset.addEventListener('click', () => selectStep(overview));

    const stages = new Map();
    const steps = [...row.querySelectorAll('.arp-captions [data-phase]')].map((caption, i) => {
        const phase = caption.dataset.phase;
        // Several steps can form one ARP request. Its shortcut starts at the first.
        if (!stages.has(phase)) {
            const key = legend.querySelector('.arp-' + phase);
            const shortcut = button(key.textContent.trim(), () => {
                selectStep(row.dataset.phase === phase ? overview : i);
            });
            shortcut.dataset.phase = phase;
            shortcut.className = key.className;
            shortcut.prepend(key.querySelector('svg').cloneNode(true));
            shortcuts.append(shortcut);
            stages.set(phase, shortcut);
        }
        return {caption, title: caption.querySelector('h4').textContent, ...caption.dataset};
    });

    function show(index) {
        const step = steps[index];
        row.dataset.phase = step?.phase ?? 'overview';
        header.textContent = step ? `Step ${index + 1} / ${stages.get(step.phase).textContent}` : overviewLabel;
        reset.disabled = !step;
        summary.hidden = Boolean(step);
        for (const {caption} of steps) caption.hidden = caption !== step?.caption;
        for (const [phase, shortcut] of stages) {
            shortcut.setAttribute('aria-pressed', String(phase === step?.phase));
        }
        flow.show(step);
    }

    return {row, steps, show, move: flow.move};
}

export function enableVpnTabs(figure) {
    const play = figure.querySelector('.arp-play');
    const previous = figure.querySelector('.arp-previous');
    const next = figure.querySelector('.arp-next');
    const speed = figure.querySelector('.arp-speed');
    const progress = figure.querySelector('.arp-progress');
    const count = figure.querySelector('.arp-count');
    const legend = figure.querySelector('.arp-key');
    const panels = [...figure.querySelectorAll('.arp-row')].map(row => preparePanel(row, legend, selectStep));
    let panel;
    let index = overview;
    let fraction = 0;
    let animation = null;
    let lastTime = 0;

    function updateControls() {
        const playing = animation !== null;
        const label = playing ? 'Pause' : fraction === 1 ? 'Replay' : fraction > 0 ? 'Resume' : 'Play';
        play.dataset.state = label.toLowerCase();
        play.querySelector('span').textContent = label;
        previous.disabled = index === overview;
        next.disabled = index === panel.steps.length - 1;
    }

    function paint() {
        if (index === overview) return;
        panel.move(fraction);
        progress.children[index].style.setProperty('--filled', fraction * 100 + '%');
    }

    function show(i) {
        index = i;
        fraction = 0;
        panel.show(index);
        const total = panel.steps.length;
        count.textContent = index === overview ? total + ' steps' : (index + 1) + ' / ' + total;
        [...progress.children].forEach((segment, j) => {
            segment.style.setProperty('--filled', j < index ? '100%' : '0%');
            segment.setAttribute('aria-pressed', String(j === index));
        });
        updateControls();
        paint();
    }

    function pause() {
        cancelAnimationFrame(animation);
        animation = null;
        document.removeEventListener('visibilitychange', pause);
        updateControls();
    }

    function selectStep(i) {
        pause();
        show(i === index ? overview : i);
        publish();
    }

    function tick(time) {
        if (!figure.isConnected) return pause();
        const duration = Number(panel.steps[index].seconds) * 1000;
        const rate = BASE_SPEED * Number(speed.value);
        fraction = Math.min(1, fraction + Math.max(0, time - lastTime) * rate / duration);
        lastTime = time;
        paint();
        if (fraction === 1) {
            if (index === panel.steps.length - 1) return pause();
            show(index + 1);
            publish('playback');
        }
        animation = requestAnimationFrame(tick);
    }

    play.addEventListener('click', () => {
        if (animation !== null) return pause();
        if (index === overview || fraction === 1) show(0);
        publish();
        lastTime = performance.now();
        animation = requestAnimationFrame(tick);
        document.addEventListener('visibilitychange', pause);
        updateControls();
    });
    previous.addEventListener('click', () => selectStep(index - 1));
    next.addEventListener('click', () => selectStep(index + 1));

    const tabs = document.createElement('div');
    tabs.className = 'arp-tabs';
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'SoftEther Local Bridge setup');

    function selectTab(selected, step = overview) {
        if (panel && panel !== panels[selected]) panel.show(overview);
        panel = panels[selected];
        pause();
        panels.forEach(({row}, i) => {
            const active = i === selected;
            const tab = tabs.children[i];
            tab.setAttribute('aria-selected', String(active));
            tab.tabIndex = active ? 0 : -1;
            row.hidden = !active;
        });
        progress.replaceChildren(...panel.steps.map(({label, title, phase}, i) => {
            const segment = button(label, () => selectStep(i));
            const number = document.createElement('span');
            number.textContent = `[${i + 1}]`;
            segment.prepend(number);
            segment.dataset.phase = phase;
            segment.title = title;
            segment.setAttribute('aria-label', `${i + 1} ${label}. ${title}`);
            return segment;
        }));
        show(step);
    }

    function openTab(i) {
        selectTab(i);
        publish();
    }

    panels.forEach(({row}, i) => {
        const heading = row.querySelector('.arp-notes > h4');
        const tab = button(heading.querySelector('span').textContent, () => openTab(i));
        tab.id = row.id + '-tab';
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-controls', row.id);
        tab.setAttribute('aria-label', heading.textContent);
        tab.addEventListener('keydown', event => {
            const size = panels.length;
            const target = {Home: 0, End: size - 1, ArrowLeft: (i + size - 1) % size, ArrowRight: (i + 1) % size}[event.key];
            if (target === undefined) return;
            event.preventDefault();
            openTab(target);
            tabs.children[target].focus();
        });
        tabs.append(tab);
        row.setAttribute('role', 'tabpanel');
        row.setAttribute('aria-labelledby', tab.id);
    });

    figure.querySelector('figcaption').append(tabs);
    figure.classList.add('arp-ready');
    const key = panel => panel.row.id.slice('vpn-'.length);
    const initial = panels.findIndex(({row}) => location.hash === '#' + row.id);
    selectTab(Math.max(0, initial));
    const publish = linkDiagram(figure, 'vpn', () => {
        const view = {setup: key(panel)};
        if (index !== overview) view.step = index + 1;
        if (speed.value !== '1') view.speed = speed.value;
        return view;
    }, ({setup, step, speed: rate}) => {
        const tab = Math.max(0, panels.findIndex(item => key(item) === setup));
        const i = Number(step) - 1;
        speed.value = [...speed.options].some(option => option.value === rate) ? rate : '1';
        selectTab(tab, panels[tab].steps[i] ? i : overview);
    });
    speed.addEventListener('change', () => publish());
}
