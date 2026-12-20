import {use, useLayoutEffect, useRef} from 'react';
import {useNavigate} from 'react-router';
import {useTheme} from 'styled-components';
import type {GuideChapter} from './guideCatalog';

function readSections(main: HTMLElement) {
    const sections: GuideChapter[] = [];
    const numbered = !main.hasAttribute('data-unnumbered');
    const recipe = main.querySelector('.recipe');
    const headings = recipe ? recipe.querySelectorAll<HTMLHeadingElement>('article h2') : main.querySelectorAll('h2');
    for (const heading of headings) {
        const id = heading.id || heading.parentElement?.id;
        if (!id) continue;
        const title = heading.textContent.trim();
        const number = numbered ? sections.length + 1 : null;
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
    const metadata = Array.from(source.head.querySelectorAll<HTMLMetaElement>(
        'meta[name="description"], meta[name="keywords"], meta[name="author"], meta[name^="guide-"]',
    ));
    const styles = Array.from(source.head.querySelectorAll(
        'style:not([data-styled], [data-vite-dev-id]), link[rel="stylesheet"]:not([href^="/guides/_shared/"])',
    ));
    return {
        path, main, sections, metadata, styles, title: source.title, lang: source.documentElement.lang || 'en',
        photoLinks: Array.from(main.querySelectorAll<HTMLAnchorElement>('a.photo[href]')),
        colour: metadata.find(tag => tag.name === 'guide-colour')?.content,
        breadcrumbs: main.querySelector('.breadcrumbs'),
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
        const {main, title, metadata, styles, colour, lang} = guide;
        const root = document.documentElement;
        root.dataset.guide = '';
        root.lang = lang;
        if (colour && /^#[0-9a-f]{6}$/i.test(colour)) root.style.setProperty('--guide-colour', colour);
        document.title = title;
        document.head.append(...metadata, ...styles);
        layout.current.append(main);
        main.dispatchEvent(new Event('guide:mount', {bubbles: true}));
        return () => {
            main.querySelector<HTMLDialogElement>('dialog[open]')?.close();
            main.remove();
            for (const tag of [...metadata, ...styles]) tag.remove();
            document.title = 'Sir Daniel III';
            root.lang = 'en';
            delete root.dataset.guide;
            delete root.dataset.theme;
            root.style.removeProperty('--guide-colour');
        };
    }, [guide]);

    useLayoutEffect(() => {
        if (!guide) return;
        const followLink = (event: MouseEvent) => {
            if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            const link = event.target instanceof Element ? event.target.closest('a') : null;
            if (!link || link.target || link.hasAttribute('download') || link.origin !== location.origin) return;
            if (link.pathname === location.pathname || !/^\/guides\/(?:[a-z0-9-]+\/)*(?:index\.html)?$/.test(link.pathname)) return;
            event.preventDefault();
            void navigate(link.pathname + link.search + link.hash, {
                state: link.dataset.guideSection ? {guideSection: link.dataset.guideSection} : undefined,
            });
        };
        guide.main.addEventListener('click', followLink);
        return () => { guide.main.removeEventListener('click', followLink); };
    }, [guide, navigate]);

    return layout;
}
