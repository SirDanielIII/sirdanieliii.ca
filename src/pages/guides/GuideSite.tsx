import {useEffectEvent, useLayoutEffect, useMemo, useRef} from 'react';
import {useJson} from '../../shared/media/useJson';
import type {GuideDocument} from './guideDocument';
import PhotoViewer, {type ViewerPhoto} from '../portfolio/photography/PhotoViewer';
import {gallerySource, type Photo} from '../portfolio/photography/photography';
import {usePhotoSelection} from '../portfolio/photography/usePhotoSelection';

function isPhotoList(value: unknown): value is Photo[] {
    return Array.isArray(value) && value.every((photo: unknown) =>
        photo !== null && typeof photo === 'object' && 'src' in photo && typeof photo.src === 'string'
        && 'id' in photo && typeof photo.id === 'string');
}

// Mounted only for guides with photo links. Plain HTML images remain usable
// while the viewer metadata loads, or if its request fails.
export function GuidePhotos({guide}: { guide: GuideDocument }) {
    const {photoLinks, path, title} = guide;
    const slug = path.slice('/guides/'.length, -1);
    const {data: photos} = useJson<Photo[]>('/scripts/list_guides.php?photos=' + encodeURIComponent(slug), isPhotoList);
    const {opener, requestedPhoto, openPhoto, closePhoto} = usePhotoSelection();
    // The links stay mounted while the viewer changes the URL.
    const openFromLink = useEffectEvent(openPhoto);
    const {targets, items} = useMemo(() => {
        const records = new Map(photos?.map(photo => [photo.src.split('?')[0], photo]));
        // A recipe step can reuse the cover. Both links open the same slide.
        const slides = new Map<string, ViewerPhoto>();
        const targets = photoLinks.map((link, index) => {
            const src = new URL(link.getAttribute('href') ?? '', location.origin + path);
            const record = src.origin === location.origin ? records.get(src.pathname) : undefined;
            const existing = slides.get(src.href);
            if (existing) return {link, item: existing, preview: record && gallerySource(record), duplicate: true};
            const image = link.querySelector('img');
            const alt = image?.getAttribute('alt') ?? record?.alt ?? title;
            const item: ViewerPhoto = record ? {...record, alt, description: record.description || alt} : {
                id: 'guide-' + String(index + 1), src: src.href, alt,
                title: link.title || title, category_title: '', description: alt,
                width: image?.width ?? null, height: image?.height ?? null,
            };
            slides.set(src.href, item);
            return {link, item, preview: record && gallerySource(record), duplicate: false};
        });
        return {targets, items: Array.from(slides.values())};
    }, [photoLinks, path, title, photos]);

    useLayoutEffect(() => {
        const controller = new AbortController();
        const {signal} = controller;
        targets.forEach(({link, item, preview, duplicate}, index) => {
            const image = link.querySelector('img');
            if (image && preview && new URL(image.getAttribute('src') ?? '', location.origin + path).pathname !== preview.split('?')[0]) {
                image.src = preview;
            }
            link.setAttribute('aria-haspopup', 'dialog');
            if (!duplicate && (!link.id || link.id === 'photo-guide-' + String(index + 1))) link.id = 'photo-' + item.id;
            link.addEventListener('click', event => {
                if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                openFromLink(item.id, link);
            }, {signal});
        });
        return () => {
            controller.abort();
        };
    }, [targets, path]);

    // An early click can already have opened the plain HTML image.
    const selected = requestedPhoto === null ? null : targets.find(({item}, i) =>
        item.id === requestedPhoto || requestedPhoto === 'guide-' + String(i + 1));
    return !selected ? null : <PhotoViewer items={items} index={items.indexOf(selected.item)}
                                           opener={opener} onNavigate={openPhoto} onClose={closePhoto}/>;
}

// Pages with independent scripts need their own document and load events.
// Only that content runs in a frame. The ordinary guide templates render inline.
export function StandaloneGuide({path}: { path: string }) {
    const frame = useRef<HTMLIFrameElement>(null);
    useLayoutEffect(() => {
        const el = frame.current;
        if (!el) return;
        const resize = () => {
            const body = el.contentDocument?.body;
            if (body) el.style.height = String(Math.ceil(body.getBoundingClientRect().height)) + 'px';
        };
        const observer = new ResizeObserver(resize);

        function loaded() {
            const doc = el?.contentDocument;
            if (!doc?.body) return;
            observer.disconnect();
            observer.observe(doc.body);
        }

        el.addEventListener('load', loaded);
        if (el.contentDocument?.readyState === 'complete') loaded();
        return () => {
            observer.disconnect();
            el.removeEventListener('load', loaded);
        };
    }, []);
    return <main className="standalone-guide">
        <iframe ref={frame} src={path} title="Guide content" data-guide-embed=""/>
    </main>;
}
