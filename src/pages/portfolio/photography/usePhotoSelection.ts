import {useCallback, useState} from 'react';
import {useLocation, useNavigate} from 'react-router';

/** One history entry per viewing session. Preserve the page's filters and chapter. */
export function usePhotoSelection() {
    const [opener, setOpener] = useState<HTMLElement | null>(null);
    const location = useLocation();
    const {search, hash} = location;
    const navigate = useNavigate();
    const requestedPhoto = new URLSearchParams(search).get('photo');
    const viewerState = location.state as {photographyViewer?: boolean} | null;

    const openPhoto = useCallback((id: string, trigger?: HTMLElement) => {
        if (trigger) setOpener(trigger);
        const next = new URLSearchParams(search);
        next.set('photo', id);
        void navigate({search: next.toString(), hash}, {
            replace: Boolean(requestedPhoto),
            state: requestedPhoto ? viewerState : {photographyViewer: true},
        });
    }, [hash, navigate, requestedPhoto, search, viewerState]);

    function closePhoto() {
        if (viewerState?.photographyViewer) {
            void navigate(-1);
        } else {
            // A shared photo URL has no previous gallery entry to return to.
            const next = new URLSearchParams(search);
            next.delete('photo');
            void navigate({search: next.toString(), hash}, {replace: true});
        }
    }

    return {opener, requestedPhoto, openPhoto, closePhoto};
}
