import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {Link, NavigationType, useLocation, useNavigationType} from 'react-router';
import {SiteCopyright, WebsiteVersion} from '../../shared/layout/Footer';
import {categoryDetails, revealGuide, toggleGuideBranch, type GuideBranches, type GuideChapter, type GuideNode} from './guideCatalog';
import {Sidebar, PageRow} from '../../css/guides/GuideSidebar.styles';

interface SidebarProps {
    library: GuideNode;
    page?: string;
    category?: string;
    sections?: GuideChapter[];
    onCategory?: (id: string) => void;
    retry?: () => void;
}

function readBranches(): GuideBranches {
    try {
        const folders = sessionStorage.getItem('guides.collapsed') ?? '';
        return {expandedDocs: [], collapsedFolders: folders.split(' ').filter(Boolean)};
    } catch {
        return {expandedDocs: [], collapsedFolders: []};
    }
}

function chapterId(hash: string) {
    try {
        return decodeURIComponent(hash.slice(1).split(/[?/]/, 1)[0]);
    } catch {
        return '';
    }
}

function showCurrentEntry(list: HTMLElement) {
    const current = list.querySelector('[aria-current="location"]') ?? list.querySelector('[aria-current="page"]');
    const row = current?.getBoundingClientRect();
    if (!row?.height) return;
    // Only scroll the tree. scrollIntoView can also move the article.
    const bounds = list.getBoundingClientRect();
    if (row.top < bounds.top) list.scrollTop += row.top - bounds.top;
    else if (row.bottom > bounds.bottom) list.scrollTop += row.bottom - bounds.bottom;
}

export default function GuideSidebar({library, page, category = '', sections, onCategory, retry}: SidebarProps) {
    const route = useLocation();
    const navigation = useNavigationType();
    const {hash, search, key} = route;
    const chapter = chapterId(hash);
    const sidebar = useRef<HTMLElement>(null);
    const menuButton = useRef<HTMLButtonElement>(null);
    const tree = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);
    const [branches, setBranches] = useState(readBranches);

    // Only an explicit destination opens branches. The highlighted category can also
    // change as the reader types a search, and the hash follows the reading position.
    const {guideScroll, guideTop = false, guideSection} = (route.state ?? {}) as {
        guideScroll?: boolean;
        guideTop?: boolean;
        guideSection?: string;
    };
    const destination = page ? page.slice('/guides/'.length, -1) : new URLSearchParams(search).get('category') ?? '/';
    const [last, setLast] = useState<{ key: string; path: string; chapter: string }>();
    if (library.count && (last?.key !== key || last.path !== destination || last.chapter !== chapter)) {
        setLast({key, path: destination, chapter});
        // Back from a photo can restore an earlier click's route state.
        const reselected = navigation !== NavigationType.Pop && last?.path === destination
            && (guideTop || (guideSection === chapter && last.chapter === chapter));
        if (last?.path !== destination || reselected || (!guideScroll && last.chapter !== chapter)) {
            setBranches(revealGuide(branches, library, destination, reselected));
        }
        if (last && open && !guideScroll && !(page && reselected && guideTop)) setOpen(false);
    }

    useEffect(() => {
        try {
            sessionStorage.setItem('guides.collapsed', branches.collapsedFolders.join(' '));
        } catch { /* Browsing still works without storage. */
        }
    }, [branches.collapsedFolders]);

    useEffect(() => {
        if (!open) return;
        const outside = (event: PointerEvent) => {
            if (event.target instanceof Node && !sidebar.current?.contains(event.target)) setOpen(false);
        };
        const escape = (event: KeyboardEvent) => {
            if (event.key !== 'Escape' || event.defaultPrevented) return;
            setOpen(false);
            menuButton.current?.focus({preventScroll: true});
        };
        const mobile = window.matchMedia('(max-width: 960px)');
        const close = () => {
            setOpen(false);
        };
        document.addEventListener('pointerdown', outside);
        document.addEventListener('keydown', escape);
        mobile.addEventListener('change', close);
        return () => {
            document.removeEventListener('pointerdown', outside);
            document.removeEventListener('keydown', escape);
            mobile.removeEventListener('change', close);
        };
    }, [open]);

    // The same list scrolls in both layouts, with a saved position for each.
    useLayoutEffect(() => {
        const list = tree.current;
        if (!list || !library.count) return;
        const mobile = window.matchMedia('(max-width: 960px)');
        const key = () => mobile.matches ? 'guides.tree.mobile' : 'guides.tree.desktop';
        const remember = () => {
            if (!list.clientHeight || list.scrollHeight <= list.clientHeight) return;
            try {
                sessionStorage.setItem(key(), String(list.scrollTop));
            } catch { /* Storage can be disabled. */
            }
        };
        const restore = () => {
            if (mobile.matches && !open) return;
            try {
                list.scrollTop = Number(sessionStorage.getItem(key()));
            } catch { /* Keep the browser's position. */
            }
            showCurrentEntry(list);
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
    }, [library.count, open]);

    useLayoutEffect(() => {
        if (tree.current) showCurrentEntry(tree.current);
    }, [page, chapter, category]);

    function categoryLink(id: string, label: string, count: number) {
        if (id === library.path) {
            return <Link to="/guides/" aria-current={!page && !category ? 'page' : undefined}
                         replace={!page} state={{guideTop: true}}>
                {label}<span aria-hidden="true">{count}</span>
            </Link>;
        }
        const current = !page && category === id ? 'page' : undefined;
        const children = <>
            <span><span aria-hidden="true">{categoryDetails(id).emoji}</span> {label}</span>
            <span>{count}</span>
        </>;
        return onCategory ? (
            <button type="button" aria-current={current} onClick={() => {
                onCategory(id);
            }}>{children}</button>
        ) : <Link to={'/guides/?category=' + id}>{children}</Link>;
    }

    const chapterPage = branches.expandedDocs[branches.expandedDocs.length - 1];

    function branch(node: GuideNode) {
        const {path, label, guide, children, count} = node;
        const current = !!guide && guide.url === page;
        const chapters = current ? sections : guide?.chapters;
        const expandable = children.size > 0 || !!chapters?.length;
        const expanded = guide ? branches.expandedDocs.includes(path) : !branches.collapsedFolders.includes(path);
        const groupId = node === library ? 'guide-categories' : 'group-' + path;
        const toggle = expandable && (
            <button type="button" aria-expanded={expanded} aria-controls={groupId}
                    aria-label={(expanded ? 'Collapse ' : 'Expand ') + (guide?.title ?? label)}
                    onClick={() => {
                        setBranches(previous => toggleGuideBranch(previous, node));
                    }}>
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                    <path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8"
                          strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
            </button>
        );
        const entry = guide ? (
            <PageRow $colour={guide.colour}>
                {toggle}
                <Link to={{pathname: guide.url, search: current ? search : ''}} replace={current} state={current ? {guideTop: true} : undefined}
                      aria-current={current ? 'page' : undefined}>{guide.title}</Link>
            </PageRow>
        ) : (
            <PageRow className="group" $category={categoryDetails(path).accent}>
                {toggle}{categoryLink(path, label, count)}
            </PageRow>
        );

        if (!expandable) return entry;
        return <>
            {entry}
            <ul id={groupId} hidden={!expanded}>
                {guide && chapterPage === path && chapters?.map(section => {
                    const title = section.number === null ? section.title : `${String(section.number)}. ${section.title}`;
                    const fragment = '#' + encodeURIComponent(section.id);
                    return <li className="sections" key={section.id}>
                        <Link to={{pathname: guide.url, search: current ? search : '', hash: fragment}}
                              state={{guideSection: section.id}}
                              aria-current={current && chapter === section.id ? 'location' : undefined}>{title}</Link>
                    </li>;
                })}
                {Array.from(children.values(), child => <li key={child.path}>{branch(child)}</li>)}
            </ul>
        </>;
    }

    return (
        <Sidebar ref={sidebar} aria-label="Guide navigation">
            <button ref={menuButton} className="toggle" type="button" aria-expanded={open} aria-controls="guide-panel"
                    onClick={() => {
                        setOpen(!open);
                    }}>
                Browse guides <span aria-hidden="true">{open ? '−' : '+'}</span>
            </button>
            <div id="guide-panel" className={open ? 'open' : ''}>
                <div className="site-info">
                    <WebsiteVersion/>
                    <SiteCopyright/>
                </div>
                <div ref={tree} id="guide-tree">
                    {retry && <button type="button" onClick={retry}>Retry loading pages</button>}
                    {library.count > 0 && branch(library)}
                </div>
            </div>
        </Sidebar>
    );
}
