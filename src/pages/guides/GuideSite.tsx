import {useEffectEvent, useLayoutEffect, useMemo, useRef} from 'react';
import {createPortal} from 'react-dom';
import {Link} from 'react-router';
import {categoryLabel} from './guideCatalog';
import type {GuideDocument} from './guideDocument';
import PhotoViewer, {type ViewerPhoto} from '../portfolio/photography/PhotoViewer';
import {gallerySource, type Photo} from '../portfolio/photography/photography';
import {usePhotoSelection} from '../portfolio/photography/usePhotoSelection';

// Keep the HTML links usable without JavaScript. Portfolio supplies the dialog and navigation.
export function GuidePhotos({guide, photos}: {guide: GuideDocument; photos?: Photo[]}) {
    const {opener, requestedPhoto, openPhoto, closePhoto} = usePhotoSelection();
    // The links stay mounted while the viewer changes the URL.
    const openFromLink = useEffectEvent(openPhoto);
    const {photoLinks, path, title} = guide;
    const items = useMemo(() => {
        const records = new Map(photos?.map(photo => [photo.src.split('?')[0], photo]));
        return photoLinks.map((link, index) => {
            const src = new URL(link.getAttribute('href') ?? '', location.origin + path);
            const record = src.origin === location.origin ? records.get(src.pathname) : undefined;
            const image = link.querySelector('img');
            const alt = image?.alt ?? record?.alt ?? title;
            const item: ViewerPhoto = record ? {...record, alt, description: record.description || alt} : {
                id: 'guide-' + String(index + 1), src: src.href, alt,
                title: link.title || title, category_title: '', description: alt,
                width: image?.width ?? null, height: image?.height ?? null,
            };
            return {item, preview: record && gallerySource(record)};
        });
    }, [photoLinks, path, title, photos]);

    useLayoutEffect(() => {
        const controller = new AbortController();
        const {signal} = controller;
        photoLinks.forEach((link, index) => {
            const {item, preview} = items[index];
            const image = link.querySelector('img');
            if (image && preview && new URL(image.getAttribute('src') ?? '', location.origin + path).pathname !== preview.split('?')[0]) {
                image.src = preview;
            }
            link.setAttribute('aria-haspopup', 'dialog');
            if (!link.id || link.id === 'photo-guide-' + String(index + 1)) link.id = 'photo-' + item.id;
            link.addEventListener('click', event => {
                if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                openFromLink(item.id, link);
            }, {signal});
        });
        return () => { controller.abort(); };
    }, [photoLinks, items, path]);

    // A click made while the catalogue loads can already have opened the plain HTML image.
    const index = requestedPhoto === null ? -1 : items.findIndex(({item}, i) =>
        item.id === requestedPhoto || requestedPhoto === 'guide-' + String(i + 1));
    return index < 0 ? null : <PhotoViewer items={items.map(({item}) => item)} index={index}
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

export function CategoryLinks({folders}: {folders: string[]}) {
    return folders.map((name, index) => {
        const category = folders.slice(0, index + 1).join('/');
        return <Link key={category} to={'/guides/?category=' + category}>{categoryLabel(name)}</Link>;
    });
}

export function GuideBreadcrumbs({guide}: {guide: GuideDocument}) {
    const {path, breadcrumbs} = guide;
    if (!breadcrumbs) return null;
    return createPortal(<CategoryLinks folders={path.split('/').slice(2, -2)}/>, breadcrumbs);
}
