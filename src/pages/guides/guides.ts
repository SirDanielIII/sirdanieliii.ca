import {useEffect, useState} from 'react';
import type {Photo} from '../portfolio/photography/photography';

export interface GuideChapter {
    id: string;
    title: string;
    number: number;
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

async function loadGuides(signal: AbortSignal): Promise<Guide[]> {
    const response = await fetch('/scripts/list_guides.php', {signal});
    if (!response.ok) throw new Error('Could not load guides.');
    const data: unknown = await response.json();
    if (!Array.isArray(data)) throw new Error('Unexpected guides response.');
    return data as Guide[];
}

export function useGuides() {
    const [guides, setGuides] = useState<Guide[]>([]);
    const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

    useEffect(() => {
        if (status !== 'loading') return;
        const controller = new AbortController();
        loadGuides(controller.signal).then(entries => {
            if (controller.signal.aborted) return;
            setGuides(entries);
            setStatus('ready');
        }).catch(() => {
            if (!controller.signal.aborted) setStatus('error');
        });
        return () => { controller.abort(); };
    }, [status]);

    return {guides, status, retry: () => { setStatus('loading'); }};
}
