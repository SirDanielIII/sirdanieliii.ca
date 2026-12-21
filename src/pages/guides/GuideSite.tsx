import {useEffectEvent, useLayoutEffect, useMemo, useRef, useState} from 'react';
import type {GuideDocument} from './guideDocument';
import PhotoViewer, {type ViewerPhoto} from '../portfolio/photography/PhotoViewer';
import {gallerySource, type Photo} from '../portfolio/photography/photography';
import {usePhotoSelection} from '../portfolio/photography/usePhotoSelection';

// Portfolio supplies the dialog and navigation for authored links and the generated cover.
export function GuidePhotos({guide, photos, cover}: {
    guide: GuideDocument; photos?: Photo[]; cover?: string | null;
}) {
    const {opener, requestedPhoto, openPhoto, closePhoto} = usePhotoSelection();
    const [coverFailed, setCoverFailed] = useState(false);
    // The links stay mounted while the viewer changes the URL.
    const openFromLink = useEffectEvent(openPhoto);
    const {photoLinks, coverLink, path, title} = guide;
    const showCover = cover !== null && !coverFailed;
    const {targets, items} = useMemo(() => {
        const records = new Map(photos?.map(photo => [photo.src.split('?')[0], photo]));
        const links = showCover ? photoLinks : photoLinks.filter(link => link !== coverLink);
        // A recipe step can reuse the cover. Both links open the same slide.
        const slides = new Map<string, ViewerPhoto>();
        const targets = links.map((link, index) => {
            const src = new URL(link.getAttribute('href') ?? '', location.origin + path);
            const record = src.origin === location.origin ? records.get(src.pathname) : undefined;
            const existing = slides.get(src.href);
            if (existing) return {link, item: existing, preview: record && gallerySource(record), duplicate: true};
            const image = link.querySelector('img');
            const alt = (link === coverLink ? undefined : image?.alt) ?? record?.alt ?? title;
            const item: ViewerPhoto = record ? {...record, alt, description: record.description || alt} : {
                id: 'guide-' + String(index + 1), src: src.href, alt,
                title: link.title || title, category_title: '', description: alt,
                width: image?.width ?? null, height: image?.height ?? null,
            };
            slides.set(src.href, item);
            return {link, item, preview: record && gallerySource(record), duplicate: false};
        });
        return {targets, items: Array.from(slides.values())};
    }, [photoLinks, coverLink, path, title, photos, showCover]);

    useLayoutEffect(() => {
        const controller = new AbortController();
        const {signal} = controller;
        coverLink?.toggleAttribute('hidden', !showCover || !photos);
        targets.forEach(({link, item, preview, duplicate}, index) => {
            const image = link.querySelector('img');
            if (image && link === coverLink) {
                // Wait for the catalogue before requesting an image. Loading the original
                // here would download a multi-megabyte photo even when a WebP exists.
                if (!photos) return;
                image.alt = item.alt;
                if (item.width && item.height) {
                    image.width = item.width;
                    image.height = item.height;
                }
                image.addEventListener('error', () => {
                    if (image.getAttribute('src') !== item.src) image.src = item.src;
                    else setCoverFailed(true);
                }, {signal});
                image.src = preview ?? item.src;
            } else if (image && preview && new URL(image.getAttribute('src') ?? '', location.origin + path).pathname !== preview.split('?')[0]) {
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
        return () => { controller.abort(); };
    }, [targets, path, coverLink, showCover, photos]);

    // A click made while the catalogue loads can already have opened the plain HTML image.
    const selected = requestedPhoto === null ? null : targets.find(({item}, i) =>
        item.id === requestedPhoto || requestedPhoto === 'guide-' + String(i + 1));
    return !selected ? null : <PhotoViewer items={items} index={items.indexOf(selected.item)}
        opener={opener} onNavigate={openPhoto} onClose={closePhoto}/>;
}

// Pages with independent scripts need their own document and load events.
// Only that content runs in a frame. The ordinary guide templates render inline.
export function StandaloneGuide({path}: {path: string}) {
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
            document.title = doc.title || 'Guides';
        }
        el.addEventListener('load', loaded);
        if (el.contentDocument?.readyState === 'complete') loaded();
        return () => {
            observer.disconnect();
            el.removeEventListener('load', loaded);
            document.title = 'Sir Daniel III';
        };
    }, []);
    return <main className="standalone-guide">
        <iframe ref={frame} src={path} title="Guide content" data-guide-embed=""/>
    </main>;
}
