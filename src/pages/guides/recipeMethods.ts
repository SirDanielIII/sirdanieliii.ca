import {useLayoutEffect} from 'react';
import {useLocation, useNavigate} from 'react-router';

// The first method is the photographed recipe. Older links point straight to a panel.
function recipeMethodIndex(tabs: HTMLButtonElement[], value: string | null, hash: string) {
    const linked = tabs.findIndex(tab => tab.getAttribute('aria-controls') === hash.slice(1));
    const selected = tabs.findIndex(tab => tab.value === value);
    return {index: linked >= 0 ? linked : Math.max(0, selected), panelLink: linked >= 0};
}

export function useRecipeMethods(main: HTMLElement | undefined) {
    const {pathname, search, hash} = useLocation();
    const navigate = useNavigate();

    useLayoutEffect(() => {
        const group = main?.querySelector<HTMLElement>('[data-recipe-methods]');
        const param = group?.dataset.recipeMethods;
        const list = group?.querySelector<HTMLElement>('[role="tablist"]');
        if (!group || !param || !list) return;

        const tabs = Array.from(list.querySelectorAll<HTMLButtonElement>('button[role="tab"]'));
        const params = new URLSearchParams(search);
        const {index, panelLink} = recipeMethodIndex(tabs, params.get(param), hash);
        const controller = new AbortController();
        const select = (tab: HTMLButtonElement) => {
            if (params.get(param) === tab.value && !panelLink) return;
            params.set(param, tab.value);
            void navigate({pathname, search: params.toString(), hash: panelLink ? '#' + group.id : hash}, {
                replace: panelLink, preventScrollReset: true,
                state: panelLink ? {guideSection: group.id} : undefined,
            });
        };

        tabs.forEach((tab, i) => {
            const panel = document.getElementById(tab.getAttribute('aria-controls') ?? '');
            if (!panel) return;
            const active = i === index;
            tab.tabIndex = active ? 0 : -1;
            tab.setAttribute('aria-selected', String(active));
            panel.setAttribute('role', 'tabpanel');
            panel.setAttribute('aria-labelledby', tab.id);
            panel.tabIndex = 0;
            panel.hidden = !active;
            tab.addEventListener('click', () => {
                select(tab);
            }, {signal: controller.signal});
            tab.addEventListener('keydown', event => {
                let next;
                switch (event.key) {
                    case 'ArrowLeft':
                        next = (i + tabs.length - 1) % tabs.length;
                        break;
                    case 'ArrowRight':
                        next = (i + 1) % tabs.length;
                        break;
                    case 'Home':
                        next = 0;
                        break;
                    case 'End':
                        next = tabs.length - 1;
                        break;
                    default:
                        return;
                }
                event.preventDefault();
                tabs[next].focus({preventScroll: true});
                select(tabs[next]);
            }, {signal: controller.signal});
        });
        list.hidden = false;

        // Keep the choice when scrolling replaces an old panel fragment with the chapter.
        const frame = panelLink ? requestAnimationFrame(() => {
            select(tabs[index]);
        }) : 0;
        return () => {
            cancelAnimationFrame(frame);
            controller.abort();
        };
    }, [main, pathname, search, hash, navigate]);
}
