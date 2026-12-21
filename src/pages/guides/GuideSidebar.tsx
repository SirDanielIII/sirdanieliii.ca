import {useLayoutEffect, useMemo, useRef, useState} from 'react';
import {Link, useLocation} from 'react-router';
import {SiteCopyright, WebsiteVersion} from '../../shared/layout/Footer';
import {guideTree, type Guide, type GuideChapter, type GuideNode} from './guideCatalog';
import {Sidebar, PageRow} from '../../css/guides/GuideSidebar.styles';

interface SidebarProps {
    guides: Guide[];
    page?: string;
    category?: string;
    sections?: GuideChapter[];
    onCategory?: (id: string) => void;
    retry?: () => void;
}

function useBranchPaths(key: string) {
    const [paths, setPaths] = useState<string[]>(() => {
        try { return (sessionStorage.getItem(key) ?? '').split(' ').filter(Boolean); }
        catch { return []; }
    });
    function toggle(path: string) {
        const next = paths.includes(path) ? paths.filter(value => value !== path) : [...paths, path];
        setPaths(next);
        try { sessionStorage.setItem(key, next.join(' ')); }
        catch { /* Browsing still works without storage. */ }
    }
    return [paths, toggle] as const;
}

export default function GuideSidebar({guides, page, category = '', sections, onCategory, retry}: SidebarProps) {
    const {hash, search} = useLocation();
    const tree = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);
    // Folders start open and documents start closed. Only the arrows change those choices.
    const [expandedDocs, toggleDocument] = useBranchPaths('guides.expandedDocs');
    const [collapsedFolders, toggleFolder] = useBranchPaths('guides.collapsed');
    const library = useMemo<GuideNode>(() => ({
        path: '/', label: 'Guides', count: guides.length, children: guideTree(guides),
    }), [guides]);

    // The same list scrolls in both layouts, with a saved position for each.
    useLayoutEffect(() => {
        const list = tree.current;
        if (!list || !guides.length) return;
        const mobile = window.matchMedia('(max-width: 960px)');
        const key = () => mobile.matches ? 'guides.tree.mobile' : 'guides.tree.desktop';
        const remember = () => {
            if (!list.clientHeight || list.scrollHeight <= list.clientHeight) return;
            try { sessionStorage.setItem(key(), String(list.scrollTop)); }
            catch { /* Storage can be disabled. */ }
        };
        const restore = () => {
            if (mobile.matches && !open) return;
            try { list.scrollTop = Number(sessionStorage.getItem(key())); }
            catch { /* Keep the browser's position. */ }
        };
        restore();
        mobile.addEventListener('change', restore);
        window.addEventListener('pageshow', restore);
        window.addEventListener('pagehide', remember);
        list.addEventListener('scroll', remember);
        return () => {
            mobile.removeEventListener('change', restore);
            window.removeEventListener('pageshow', restore);
            window.removeEventListener('pagehide', remember);
            list.removeEventListener('scroll', remember);
        };
    }, [guides.length, open]);

    function categoryLink(id: string, label: string, count: number) {
        if (id === library.path) {
            return <Link to="/guides/" aria-current={!page && !category ? 'page' : undefined}
                replace={!page} state={{guideTop: true}} onClick={() => { setOpen(false); }}>
                {label}<span aria-hidden="true">{count}</span>
            </Link>;
        }
        const current = !page && category === id ? 'page' : undefined;
        const children = <>{label}<span>{count}</span></>;
        return onCategory ? (
            <button type="button" aria-current={current} onClick={() => {
                onCategory(id);
                setOpen(false);
            }}>{children}</button>
        ) : <Link to={'/guides/?category=' + id} onClick={() => { setOpen(false); }}>{children}</Link>;
    }

    function branch(node: GuideNode) {
        const {path, label, guide, children, count} = node;
        const current = !!guide && guide.url === page;
        const chapters = current ? sections : guide?.chapters;
        const expandable = children.size > 0 || !!chapters?.length;
        const expanded = guide ? expandedDocs.includes(path) : !collapsedFolders.includes(path);
        const groupId = node === library ? 'guide-categories' : 'group-' + path;
        const toggle = expandable && (
            <button type="button" aria-expanded={expanded} aria-controls={groupId}
                aria-label={(expanded ? 'Collapse ' : 'Expand ') + (guide?.title ?? label)}
                onClick={() => { if (guide) toggleDocument(path); else toggleFolder(path); }}>
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                    <path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8"
                        strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
            </button>
        );
        const entry = guide ? (
            <PageRow $colour={guide.colour}>
                {toggle}
                <Link to={guide.url} replace={current} state={current ? {guideTop: true} : undefined}
                    aria-current={current ? 'page' : undefined}
                    onClick={() => { setOpen(false); }}>{guide.title}</Link>
            </PageRow>
        ) : (
            <PageRow className="group">{toggle}{categoryLink(path, label, count)}</PageRow>
        );

        if (!expandable) return entry;
        return <>
            {entry}
            <ul id={groupId} hidden={!expanded}>
                {expanded && guide && chapters?.map(section => {
                    const title = section.number === null ? section.title : `${String(section.number)}. ${section.title}`;
                    const fragment = '#' + encodeURIComponent(section.id);
                    return <li className="sections" key={section.id}>
                        <Link to={{pathname: guide.url, search: current ? search : '', hash: fragment}}
                            state={{guideSection: section.id}}
                            aria-current={current && hash === fragment ? 'location' : undefined}
                            onClick={() => { setOpen(false); }}>{title}</Link>
                    </li>;
                })}
                {Array.from(children.values(), child => <li key={child.path}>{branch(child)}</li>)}
            </ul>
        </>;
    }

    return (
        <Sidebar aria-label="Guide navigation">
            <button className="toggle" type="button" aria-expanded={open} aria-controls="guide-panel"
                onClick={() => { setOpen(!open); }}>
                Browse guides <span aria-hidden="true">{open ? '−' : '+'}</span>
            </button>
            <div id="guide-panel" className={open ? 'open' : ''}>
                <div className="site-info">
                    <WebsiteVersion/>
                    <SiteCopyright/>
                </div>
                <div ref={tree} id="guide-tree">
                    {retry && <button type="button" onClick={retry}>Retry loading pages</button>}
                    {branch(library)}
                </div>
            </div>
        </Sidebar>
    );
}
