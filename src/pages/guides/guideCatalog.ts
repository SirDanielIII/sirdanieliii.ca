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
    description: string;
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

const categories = new Map<string, { emoji: string; accent: 'blue' | 'violet' | 'peach'; intro: string }>([
    ['documentation', {emoji: '📚', accent: 'blue', intro: 'My homelab, software and the things I\'ve figured out along the way.'}],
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

// Only the last page in this path shows chapters. A guide can itself contain subpages.
export interface GuideBranches {
    expandedDocs: string[];
    collapsedFolders: string[];
}

export function toggleGuideBranch(state: GuideBranches, {path, guide}: GuideNode): GuideBranches {
    if (guide) {
        const ancestors = state.expandedDocs.filter(parent => path.startsWith(parent + '/'));
        if (!state.expandedDocs.includes(path)) ancestors.push(path);
        return {...state, expandedDocs: ancestors};
    }
    const folders = state.collapsedFolders;
    return {
        ...state, collapsedFolders: folders.includes(path)
            ? folders.filter(folder => folder !== path) : [...folders, path]
    };
}

export function revealGuide(state: GuideBranches, root: GuideNode, path: string, reselected = false): GuideBranches {
    const expandedDocs: string[] = [];
    const collapsed = new Set(state.collapsedFolders);
    collapsed.delete(root.path);
    let node = root;
    for (const part of path.split('/').filter(Boolean)) {
        const child = node.children.get(part);
        if (!child) return state;
        node = child;
        if (node.guide) expandedDocs.push(node.path);
        else collapsed.delete(node.path);
    }
    if (reselected && state.expandedDocs[state.expandedDocs.length - 1] === path) expandedDocs.pop();
    return {expandedDocs, collapsedFolders: [...collapsed]};
}

const byTitle = new Intl.Collator('en-CA', {numeric: true, sensitivity: 'base'});

// A child may be discovered before its parent. Sort each level by its visible label.
function alphabetical(nodes: Map<string, GuideNode>): Map<string, GuideNode> {
    for (const node of nodes.values()) {
        if (node.children.size) node.children = alphabetical(node.children);
    }
    return new Map([...nodes].sort(([, a], [, b]) => byTitle.compare(a.guide?.title ?? a.label, b.guide?.title ?? b.label)));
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
    // Pin Documentation, Blog and Recipes ahead of any new categories.
    const ordered = new Map<string, GuideNode>();
    for (const path of categories.keys()) {
        const node = root.get(path);
        if (node) ordered.set(path, node);
    }
    return new Map([...ordered, ...alphabetical(root)]);
}

export function guideSearchText(guide: Guide) {
    return `${guide.title} ${guide.description}`.toLocaleLowerCase();
}

// Keep every tab available while searching, even if only a different category has matches.
export function guideResults(guides: Guide[], roots: Map<string, GuideNode>, requested: string, query: string, searchText: string[]) {
    const counts = new Map<string, number>();
    // A title such as "Sweet & Sour" should also match "sweet and sour".
    const alternate = query.replace(/ and /g, ' & ');
    const matches = guides.filter((guide, index) => {
        if (query && !searchText[index].includes(query) &&
            (alternate === query || !searchText[index].includes(alternate))) return false;
        const root = guide.category.split('/')[0];
        counts.set(root, (counts.get(root) ?? 0) + 1);
        return true;
    });
    const tabs = Array.from(roots.values(), ({path, label}) => ({path, label, count: counts.get(path) ?? 0}));
    const first = tabs.find(tab => tab.count)?.path ?? (tabs.length ? tabs[0].path : '');
    const category = requested && guides.some(guide => inCategory(guide, requested)) ? requested : first;
    const filtered = matches.filter(guide => inCategory(guide, category));
    filtered.sort((a, b) => byTitle.compare(a.title, b.title));
    return {tabs, category, filtered};
}
