// Accept earlier shared links that used one path segment per selection.
function legacyView(chapter, path) {
    const [view, detail = '', rate = ''] = path.split('/');
    if (chapter === 'hardware') return {build: view, open: detail.replaceAll('+', ' ')};
    if (chapter === 'vpn') {
        const speed = detail.endsWith('x') ? detail : rate;
        return {setup: view, step: detail, speed: speed.replace(/x$/, '')};
    }
    if (view !== 'search') return {category: view};
    try {
        return {search: decodeURIComponent(detail)};
    } catch {
        return {};
    }
}

// Each diagram owns its view names. The guide reader handles navigation when present.
export function linkDiagram(root, chapter, current, restore) {
    const prefix = chapter + '?';
    const fragment = () => prefix + new URLSearchParams(current());

    function readLink() {
        const path = location.hash.slice(1);
        if (path.startsWith(prefix) && path !== root.dataset.guideView) {
            restore(Object.fromEntries(new URLSearchParams(path.slice(prefix.length))));
        } else if (path.startsWith(chapter + '/')) {
            restore(legacyView(chapter, path.slice(prefix.length)));
        }
        root.dataset.guideView = fragment();
    }

    root.classList.add('guide-view');
    readLink();
    root.addEventListener('guide:restore', readLink);
    // Embedded diagrams can still be in the fetched document during setup.
    if (document.contains(root) && !root.closest('.nas-guide')) {
        window.addEventListener('hashchange', readLink);
    }

    return function publish(mode = 'replace') {
        const path = fragment();
        root.dataset.guideView = path;
        if (!root.isConnected || location.hash === '#' + path) return;
        // An animation can continue after the reader has moved to another chapter.
        if (mode === 'playback' && !location.hash.startsWith('#' + prefix)) return;
        const change = new CustomEvent('guide:view', {bubbles: true, cancelable: true, detail: path});
        if (root.dispatchEvent(change)) history.replaceState(history.state, '', '#' + path);
    };
}
