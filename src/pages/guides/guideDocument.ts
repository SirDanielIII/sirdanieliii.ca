import {use, useLayoutEffect, useRef} from 'react';
import {useLocation, useNavigate} from 'react-router';
import {useTheme} from 'styled-components';
import type {GuideChapter} from './guideCatalog';

function readSections(main: HTMLElement) {
    const sections: GuideChapter[] = [];
    const numbered = !main.hasAttribute('data-unnumbered');
    const recipe = main.querySelector('.recipe');
    const headings = recipe
        ? recipe.querySelectorAll<HTMLHeadingElement>('#ingredients > h2, article h2')
        : main.querySelectorAll('h2');
    let chapterNumber = 0;
    for (const heading of headings) {
        const id = heading.id || heading.parentElement?.id;
        if (!id) continue;
        const title = heading.textContent.trim();
        const number = numbered && !(recipe && id === 'ingredients') ? ++chapterNumber : null;
        if (number !== null) {
            const prefix = heading.ownerDocument.createElement('span');
            prefix.className = 'section-number';
            prefix.textContent = `${String(number)}. `;
            heading.prepend(prefix);
        }
        sections.push({id, title, number});
    }
    return sections;
}

// Cloudflare adds these scripts in transit. They don't belong to the article
// and mustn't move it into a frame where the shared photo viewer can't attach.
export function isCustomGuideScript(src: string | null, content: string) {
    if (src === '/guides/_shared/guide.js' || src === '/guides/_shared/site.js') return false;
    if (src !== null) return !/^https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js(?:[/?]|$)/.test(src);
    return !(content.includes('window.__CF$cv$params') && content.includes('/cdn-cgi/challenge-platform/'));
}

export function readGuide(source: Document, path: string) {
    const main = source.querySelector<HTMLElement>('.guide-layout > main');
    // Independent sites with their own startup scripts need their normal browser lifecycle.
    const customScript = Array.from(source.scripts).some(script =>
        isCustomGuideScript(script.getAttribute('src'), script.textContent),
    );
    if (!main || (source !== document && (customScript || source.querySelector('base')))) return null;
    const sections = readSections(main);
    const header = main.querySelector(':scope > header');
    const headerText = (selector: string) => header?.querySelector(selector)?.textContent.replace(/\s+/g, ' ').trim() ?? '';
    const title = headerText('h1') || 'Guides';
    const intro = headerText('.details');
    // The scanner has already consumed the duration and thumbnail settings.
    for (const tag of source.head.querySelectorAll('meta[name^="guide-"]:not([name="guide-colour"])')) {
        tag.remove();
    }
    const metadata = Array.from(source.head.querySelectorAll<HTMLMetaElement>(
        'meta[name="description"], meta[name="author"], meta[name="guide-colour"], meta[property^="og:"], meta[name^="twitter:"]',
    ));
    // Keep the same description when reading a static copy without PHP.
    if (intro) {
        let description = metadata.find(tag => tag.name === 'description');
        if (!description) {
            description = source.createElement('meta');
            description.name = 'description';
            metadata.push(description);
        }
        description.content = intro;
    }
    // Only guide.css stays mounted. Category and local styles travel with the article.
    const linksAndStyles = Array.from(source.head.querySelectorAll(
        'link[rel="canonical"], style:not([data-styled], [data-vite-dev-id]), link[rel="stylesheet"]:not([href="/guides/_shared/guide.css"])',
    ));
    return {
        path, main, sections, headNodes: [...metadata, ...linksAndStyles], title, lang: source.documentElement.lang || 'en',
        photoLinks: Array.from(main.querySelectorAll<HTMLAnchorElement>('a.photo[href]')),
    };
}

export type GuideDocument = NonNullable<ReturnType<typeof readGuide>>;

// Cache a small number of documents for history navigation. React keeps the current
// guide visible while the next route waits for its own promise.
type Result = GuideDocument | 'standalone' | 'error';
const pages = new Map<string, Result | Promise<Result>>();

export function rememberGuide(guide: GuideDocument) {
    pages.set(guide.path, guide);
}

async function loadDocument(path: string): Promise<Result> {
    try {
        const response = await fetch(path, {headers: {Accept: 'text/html'}});
        if (!response.ok) return 'error';
        const html = await response.text();
        const source = new DOMParser().parseFromString(html, 'text/html');
        if (source.getElementById('root')?.hasAttribute('data-site-root')) return 'error';
        return readGuide(source, path) ?? 'standalone';
    } catch {
        return 'error';
    }
}

export function useGuideDocument(path: string) {
    if (!path) return null;
    let page = pages.get(path);
    if (!page) {
        const oldest = pages.keys().next().value;
        if (pages.size >= 8 && oldest) pages.delete(oldest);
        page = loadDocument(path);
        pages.set(path, page);
    }
    return page instanceof Promise ? use(page) : page;
}

export function retryGuide(path: string) {
    pages.delete(path);
}

// Switch just above the middle of the available window, while the heading is still in view.
const readingLine = (header: number, height: number) => header + (height - header) * .4;

// Heading positions are relative to the viewport, measured at the text rather than the divider.
export function activeChapter(tops: number[], header: number, height: number, scroll: number, maxScroll: number) {
    if (!tops.length || scroll <= 1 || maxScroll <= 0) return -1;
    const visible = height - header;
    const reading = readingLine(header, height);
    const remaining = Math.max(0, maxScroll - scroll);
    // On short pages the last few headings can never reach the reading line.
    // Move it towards the final heading over the remaining scroll range.
    const lastAtBottom = tops[tops.length - 1] - remaining;
    const progress = Math.max(0, 1 - remaining / Math.min(maxScroll, visible * .7));
    const line = reading + progress * Math.max(0, lastAtBottom + 24 - reading);
    for (let i = tops.length - 1; i >= 0; i--) {
        if (tops[i] <= line) return i;
    }
    return -1;
}

function useChapterUrl(guide: GuideDocument | null) {
    const navigate = useNavigate();
    const route = useLocation();
    const {key, pathname, search, hash} = route;
    const {guideScroll, guideTop} = (route.state ?? {}) as { guideScroll?: boolean; guideTop?: boolean };
    useLayoutEffect(() => {
        if (!guide?.sections.length || new URLSearchParams(search).has('photo')) return;
        const headings = guide.sections.map(({id}) => document.getElementById(id))
            .filter((el): el is HTMLElement => !!el && guide.main.contains(el))
            .map(el => ({id: el.id, label: el.querySelector('.section-number') ?? el}));
        if (!headings.length) return;
        const header = document.querySelector('.site-shell > header');
        const menu = document.querySelector('.guide-layout > nav .toggle');
        // Old diagram links jump to the figure while the URL shows its parent chapter.
        const fragment = hash.slice(1);
        const target = !guideScroll && hash ? document.getElementById(fragment.replace('?diagram=', '/')) : null;
        const requested = target?.closest('h2');
        const chapter = requested?.id ?? target?.id.split('/')[0];
        if (target && chapter && chapter !== fragment && guide.main.contains(target) && headings.some(h => h.id === chapter)) {
            // Wait for BrowserRouter to subscribe before replacing an initial bookmark.
            const frame = requestAnimationFrame(() => {
                void navigate({pathname, search, hash: '#' + encodeURIComponent(chapter)}, {
                    replace: true, state: {guideSection: requested?.id ?? target.id},
                });
            });
            return () => {
                cancelAnimationFrame(frame);
            };
        }
        const requestedTop = requested ? parseFloat(getComputedStyle(requested).scrollMarginTop) : 0;
        // The live collection also picks up diagrams that finish loading after the article.
        const views = guide.main.getElementsByClassName('guide-view');
        const separator = hash.search(/[?/]/);
        if (separator > 1) {
            const prefix = hash.slice(1, separator) + '?';
            for (const view of views) {
                const path = view.getAttribute('data-guide-view');
                if (path?.startsWith(prefix) && hash !== '#' + path) view.dispatchEvent(new Event('guide:restore'));
            }
        }
        const replaceHash = (next: string) => {
            if (next === window.location.hash) return;
            void navigate({pathname, search, hash: next}, {
                replace: true, preventScrollReset: true, state: {guideScroll: true},
            });
        };
        const selectView = (event: Event) => {
            event.preventDefault();
            replaceHash('#' + (event as CustomEvent<string>).detail);
        };
        let frame = 0;
        const update = () => {
            frame = 0;
            if (window.location.pathname !== pathname || window.location.search !== search || window.location.hash !== hash) return;
            const height = document.documentElement.clientHeight;
            const top = Math.max(header?.getBoundingClientRect().bottom ?? 0, menu?.getBoundingClientRect().bottom ?? 0);
            // Keep an explicit chapter link while its heading is aligned with the toolbar.
            if (requested && Math.abs(requested.getBoundingClientRect().top - requestedTop) < 1) return;
            const tops = headings.map(({label}) => label.getBoundingClientRect().top);
            const index = activeChapter(tops, top, height, window.scrollY, document.documentElement.scrollHeight - height);
            const chapter = index < 0 ? '' : '#' + encodeURIComponent(headings[index].id);
            const line = readingLine(top, height);
            for (const view of views) {
                const path = '#' + (view.getAttribute('data-guide-view') ?? view.id);
                if (!path.startsWith(chapter + '?')) continue;
                const bounds = view.getBoundingClientRect();
                // On tall screens a linked diagram can fit entirely above the reading line.
                if (path === hash && bounds.top < height && bounds.bottom > top) return;
                if (tops[index] < top && bounds.top <= line && bounds.bottom > line) {
                    replaceHash(path);
                    return;
                }
            }
            replaceHash(chapter);
        };

        // An explicit jump owns its URL until the animation finishes or the reader interrupts it.
        let jumping = !guideScroll && Boolean(hash || guideTop);
        const resume = () => {
            jumping = false;
        };
        let timer = jumping ? window.setTimeout(resume, 150) : undefined;
        const schedule = () => {
            if (jumping) {
                window.clearTimeout(timer);
                timer = window.setTimeout(resume, 150);
            } else if (!frame) {
                frame = window.requestAnimationFrame(update);
            }
        };
        const controller = new AbortController();
        const options = {signal: controller.signal, passive: true};
        guide.main.addEventListener('guide:view', selectView, {signal: controller.signal});
        window.addEventListener('scroll', schedule, options);
        if (jumping) {
            for (const event of ['scrollend', 'wheel', 'touchmove', 'keydown', 'pointerdown']) {
                window.addEventListener(event, resume, options);
            }
        }
        return () => {
            controller.abort();
            window.cancelAnimationFrame(frame);
            window.clearTimeout(timer);
        };
    }, [guide, key, pathname, search, hash, guideScroll, guideTop, navigate]);
}

// The shell stays mounted. Only the active page's DOM, metadata and styles travel together.
export function useArticle(guide: GuideDocument | null) {
    const layout = useRef<HTMLDivElement>(null);
    const navigate = useNavigate();
    const {mode} = useTheme();

    useLayoutEffect(() => {
        if (!guide) return;
        document.documentElement.dataset.theme = mode;
    }, [guide, mode]);

    useLayoutEffect(() => {
        if (!guide || !layout.current) return;
        const {main, headNodes, lang} = guide;
        const root = document.documentElement;
        root.dataset.guide = '';
        root.lang = lang;
        // Moving an active stylesheet drops its rules until the browser loads it again.
        // A direct visit already has these nodes in the head when we adopt its article.
        for (const tag of headNodes) {
            if (tag.parentNode !== document.head) document.head.append(tag);
        }
        layout.current.append(main);
        main.dispatchEvent(new Event('guide:mount', {bubbles: true}));
        return () => {
            main.querySelector<HTMLDialogElement>('dialog[open]')?.close();
            main.remove();
            for (const tag of headNodes) tag.remove();
            root.lang = 'en';
            delete root.dataset.guide;
            delete root.dataset.theme;
        };
    }, [guide]);

    useChapterUrl(guide);

    // Use the reader for links between guides so Back restores the original article.
    useLayoutEffect(() => {
        if (!guide) return;
        const followLink = (event: MouseEvent) => {
            if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            const link = event.target instanceof Element ? event.target.closest('a') : null;
            if (!link || link.target || link.hasAttribute('download') || link.origin !== location.origin) return;
            if (link.pathname === location.pathname || !/^\/guides\/(?:[a-z0-9-]+\/)*(?:index\.html)?$/.test(link.pathname)) return;
            event.preventDefault();
            void navigate(link.pathname + link.search + link.hash);
        };
        guide.main.addEventListener('click', followLink);
        return () => {
            guide.main.removeEventListener('click', followLink);
        };
    }, [guide, navigate]);

    return layout;
}
