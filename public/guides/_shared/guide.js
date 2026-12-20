// Optional enhancements. The text, photos and navigation also work without JavaScript.
// Run in the head so a saved light theme never paints with the dark palette.
if (!document.currentScript.defer) {
    const root = document.documentElement;
    root.dataset.guide = '';
    try {
        root.dataset.theme = document.cookie.split('; ').includes('sd_theme=light') ? 'light' : 'dark';
    } catch {
        root.dataset.theme = 'dark';
    }
    const colour = document.querySelector('meta[name="guide-colour"]')?.content;
    if (/^#[0-9a-f]{6}$/i.test(colour)) root.style.setProperty('--guide-colour', colour);
}

// A cached article can be opened more than once. Its controls live with its own DOM.
const enhanced = new WeakSet();
function enhanceGuide(main) {
    if (!main || enhanced.has(main)) return;
    enhanced.add(main);

    for (const button of main.querySelectorAll('button[data-guide-section]')) {
        button.addEventListener('click', () => document.getElementById(button.dataset.guideSection)?.scrollIntoView());
    }

    for (const item of main.querySelectorAll('.ingredients li')) {
        const label = document.createElement('label');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        label.append(checkbox, ...item.childNodes);
        item.append(label);
    }
}
document.addEventListener('guide:mount', event => enhanceGuide(event.target));
document.addEventListener('DOMContentLoaded', () => enhanceGuide(document.querySelector('.guide-layout > main')));
