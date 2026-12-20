import {useCallback, useMemo, useState} from 'react';
import {useLocation, useNavigate} from 'react-router';
import type {Photo} from './photography';

/** Resolve shared links against the selected category first, then the full catalog. */
export function resolvePhotoSelection(requestedPhoto: string | null, filtered: Photo[], all: Photo[]) {
    if (!requestedPhoto) return null;
    const matches = (photo: Photo) => photo.id === requestedPhoto;
    const index = filtered.findIndex(matches);
    if (index >= 0) return {items: filtered, index};
    if (filtered === all) return null;

    // The photo may still be published even when the shared category no longer matches.
    const allIndex = all.findIndex(matches);
    return allIndex >= 0 ? {items: all, index: allIndex} : null;
}

/** One history entry per viewing session. Preserve the page's filters and chapter. */
export function usePhotoSelection() {
    const [opener, setOpener] = useState<HTMLElement | null>(null);
    const location = useLocation();
    const {search, hash} = location;
    const navigate = useNavigate();
    const searchParams = useMemo(() => new URLSearchParams(search), [search]);
    const requestedPhoto = searchParams.get('photo');
    const viewerState = location.state as {photographyViewer?: boolean} | null;

    const openPhoto = useCallback((id: string, trigger?: HTMLElement) => {
        if (trigger) setOpener(trigger);
        const next = new URLSearchParams(searchParams);
        next.set('photo', id);
        void navigate({search: next.toString(), hash}, {
            replace: Boolean(requestedPhoto),
            state: requestedPhoto ? viewerState : {photographyViewer: true},
        });
    }, [hash, navigate, requestedPhoto, searchParams, viewerState]);

    function closePhoto() {
        if (viewerState?.photographyViewer) {
            void navigate(-1);
        } else {
            // A shared photo URL has no previous gallery entry to return to.
            const next = new URLSearchParams(searchParams);
            next.delete('photo');
            void navigate({search: next.toString(), hash}, {replace: true});
        }
    }

    return {opener, searchParams, requestedPhoto, openPhoto, closePhoto};
}
