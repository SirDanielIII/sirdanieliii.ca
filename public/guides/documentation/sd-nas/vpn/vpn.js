import {createFlow} from './flow.js';

// The reader's speed selection multiplies this pace for all three walkthroughs.
const BASE_SPEED = 1.5;
const phases = {request: 'ARP request', reply: 'ARP reply', file: 'File data', fail: 'No reply'};
const overview = -1;

function button(label, action) {
    const control = document.createElement('button');
    control.type = 'button';
    control.textContent = label;
    control.addEventListener('click', action);
    return control;
}

// Turn the static guide into controls without keeping a second copy of the text.
function preparePanel(row, selectStep) {
    const captions = row.querySelector('.arp-captions');
    const reset = row.querySelector('.arp-overview');
    const overviewLabel = reset.textContent;
    const flow = createFlow(row.querySelector('.arp-map'));
    reset.addEventListener('click', () => selectStep(overview));

    const steps = [...row.querySelectorAll('.arp-steps li')].map((item, i) => {
        const title = item.querySelector('b');
        const control = button(title.textContent, () => selectStep(i));
        control.title = 'Select this step again to see the full diagram';
        title.replaceWith(control);
        captions.append(item.querySelector('p'));
        return {control, ...item.dataset};
    });

    function show(index) {
        const step = steps[index];
        row.dataset.phase = step?.phase ?? 'overview';
        reset.textContent = step ? phases[step.phase] : overviewLabel;
        reset.title = step ? 'Return to overview' : '';
        reset.disabled = !step;
        steps.forEach(({control}, i) => {
            control.setAttribute('aria-pressed', String(i === index));
            control.classList.toggle('arp-done', i < index);
        });
        // The overview is the first caption. Reserve space for the tallest one.
        [...captions.children].forEach((caption, i) => {
            caption.hidden = i !== index + 1;
        });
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
    const panels = [...figure.querySelectorAll('.arp-row')].map(row => preparePanel(row, selectStep));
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
        }
        animation = requestAnimationFrame(tick);
    }

    play.addEventListener('click', () => {
        if (animation !== null) return pause();
        if (index === overview || fraction === 1) show(0);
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

    function selectTab(selected) {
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
        progress.replaceChildren(...panel.steps.map(({control, phase}, i) => {
            const segment = button('', () => selectStep(i));
            segment.dataset.phase = phase;
            segment.title = (i + 1) + '. ' + control.textContent;
            segment.setAttribute('aria-label', segment.title);
            return segment;
        }));
        show(overview);
    }

    panels.forEach(({row}, i) => {
        const tab = button('', () => selectTab(i));
        tab.id = row.id + '-tab';
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-controls', row.id);
        tab.append(...row.querySelector('h4').cloneNode(true).childNodes);
        tab.addEventListener('keydown', event => {
            const size = panels.length;
            const target = {Home: 0, End: size - 1, ArrowLeft: (i + size - 1) % size, ArrowRight: (i + 1) % size}[event.key];
            if (target === undefined) return;
            event.preventDefault();
            selectTab(target);
            tabs.children[target].focus();
        });
        tabs.append(tab);
        row.setAttribute('role', 'tabpanel');
        row.setAttribute('aria-labelledby', tab.id);
    });

    figure.querySelector('.arp-legend').before(tabs);
    figure.classList.add('arp-ready');
    selectTab(0);
}
