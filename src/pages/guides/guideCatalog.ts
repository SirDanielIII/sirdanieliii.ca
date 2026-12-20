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
}

export function categoryLabel(id: string) {
    return id.split('/').map(folder => folder.split('-').map(word =>
        word === 'ai' ? 'AI' : word.charAt(0).toUpperCase() + word.slice(1),
    ).join(' ')).join(' / ');
}

export function inCategory(guide: Guide, path: string) {
    return !path || guide.category === path || guide.category.startsWith(path + '/');
}

export function guideCardTags(guide: Guide) {
    return inCategory(guide, 'recipes') ? guide.tags : guide.tags.slice(0, 3);
}

export interface GuideNode {
    path: string;
    label: string;
    guide?: Guide;
    children: Map<string, GuideNode>;
    count: number;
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
    return root;
}

/** Keep one searchable string per guide so phrases can span adjacent fields. */
export function guideSearchText(guide: Guide) {
    return [guide.title, guide.description, categoryLabel(guide.category), guide.author, ...guide.tags]
        .join(' ').toLocaleLowerCase();
}
