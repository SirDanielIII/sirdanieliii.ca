import type {Photo} from '../portfolio/photography/photography';

export interface GuideChapter {
    id: string;
    title: string;
    number: number | null;
}

export interface Guide {
    url: string;
    category: string;
    title: string;
    chapters: GuideChapter[];
    photos: Photo[];
    description: string;
    tags: string[];
    author: string;
    time: string;
    colour: string;
    cover: string | null;
    coverPosition?: string;
}

export function categoryLabel(id: string) {
    return id.split('/').map(folder => folder.split('-').map(word =>
        word === 'ai' ? 'AI' : word.charAt(0).toUpperCase() + word.slice(1),
    ).join(' ')).join(' / ');
}

export function inCategory(guide: Guide, path: string) {
    return !path || guide.category === path || guide.category.startsWith(path + '/');
}

const categories = new Map<string, {emoji: string; accent: 'blue' | 'violet' | 'peach'; intro: string}>([
    ['documentation', {emoji: '📚', accent: 'blue', intro: 'My homelab, software and the things I’ve figured out along the way.'}],
    ['blog', {emoji: '✍️', accent: 'violet', intro: 'Personal stories, memories and whatever else is on my mind.'}],
    ['recipes', {emoji: '🍳', accent: 'peach', intro: 'A collection of 爸爸妈妈\'s best dishes, and some of my mine.'}],
]);

export function categoryDetails(path: string) {
    return categories.get(path.split('/')[0]) ?? {emoji: '📁', accent: 'gold' as const, intro: ''};
}

export interface GuideNode {
    path: string;
    label: string;
    guide?: Guide;
    children: Map<string, GuideNode>;
    count: number;
}

// Expand the guide itself as well as each folder or guide containing it.
export function guideBranches(page: string | undefined) {
    if (!page) return [];
    const parts = page.slice('/guides/'.length, -1).split('/');
    return ['/', ...parts.map((_, index) => parts.slice(0, index + 1).join('/'))];
}

export function guideTree(guides: Guide[]) {
    const root = new Map<string, GuideNode>();
    for (const guide of guides) {
        let siblings = root;
        let path = '';
        for (const part of guide.url.slice('/guides/'.length, -1).split('/')) {
            path = path ? path + '/' + part : part;
            let node = siblings.get(part);
            if (!node) {
                node = {path, label: categoryLabel(part), children: new Map(), count: 0};
                siblings.set(part, node);
            }
            node.count++;
            if ('/guides/' + path + '/' === guide.url) node.guide = guide;
            siblings = node.children;
        }
    }
    // New article titles shouldn't reorder the tabs. Other folders follow in discovery order.
    const ordered = new Map<string, GuideNode>();
    for (const path of categories.keys()) {
        const node = root.get(path);
        if (node) ordered.set(path, node);
    }
    return new Map([...ordered, ...root]);
}

/** Keep one searchable string per guide so phrases can span adjacent fields. */
export function guideSearchText(guide: Guide) {
    return [guide.title, guide.description, categoryLabel(guide.category), guide.author, ...guide.tags]
        .join(' ').toLocaleLowerCase();
}

// Keep every tab available while searching, even if only a different category has matches.
export function guideResults(guides: Guide[], roots: Map<string, GuideNode>, requested: string, query: string, searchText: string[]) {
    const counts = new Map<string, number>();
    const matches = guides.filter((guide, index) => {
        if (query && !searchText[index].includes(query)) return false;
        const root = guide.category.split('/')[0];
        counts.set(root, (counts.get(root) ?? 0) + 1);
        return true;
    });
    const tabs = Array.from(roots.values(), ({path, label}) => ({path, label, count: counts.get(path) ?? 0}));
    const first = tabs.find(tab => tab.count)?.path ?? (tabs.length ? tabs[0].path : '');
    const category = requested && guides.some(guide => inCategory(guide, requested)) ? requested : first;
    return {tabs, category, filtered: matches.filter(guide => inCategory(guide, category))};
}
