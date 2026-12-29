import {startTransition, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import GuideSidebar from './GuideSidebar';
import {Link, useLocation, useSearchParams} from 'react-router';
import {GuidePhotos, StandaloneGuide} from './GuideSite';
import {retryGuide, useArticle, useGuideDocument} from './guideDocument';
import {useRecipeMethods} from './recipeMethods';
import {categoryDetails, categoryLabel, guideResults, guideSearchText, guideTree, inCategory, type Guide} from './guideCatalog';
import {useGuides} from './guides';
import {
    Page, Intro, LibraryTools, Search, SearchToggle, VisuallyHidden, CategoryTabs,
    GuideList, GuideLink, Thumbnail, GuideMeta, EmptyState, ActionButton,
} from '../../css/guides/GuidesPage.styles';

function categoryIcon(guide: Guide) {
    if (inCategory(guide, 'recipes')) return 'M3 3v6a3 3 0 0 0 6 0V3M6 3v18M19 21V3c-3 1-5 5-5 10h5';
    if (inCategory(guide, 'blog')) return 'M3 21l1-5L16.5 3.5a2.83 2.83 0 0 1 4 4L8 20zM14 6l4 4';
    return 'M5 3h9l5 5v13H5zM14 3v5h5M9 12h6M9 16h5';
}

const GuideThumbnail = ({guide}: { guide: Guide }) => {
    const [failed, setFailed] = useState<string | null>(null);
    return (
        <Thumbnail aria-hidden="true">
            {guide.cover && guide.cover !== failed ? (
                <img src={guide.cover} alt="" loading="lazy" style={{objectPosition: guide.coverPosition}}
                     onError={() => {
                         setFailed(guide.cover);
                     }}/>
            ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"
                     strokeLinecap="round" strokeLinejoin="round">
                    <path d={categoryIcon(guide)}/>
                </svg>
            )}
        </Thumbnail>
    );
};

const GuideRow = ({guide}: { guide: Guide }) => (
    <GuideLink to={guide.url} $colour={guide.colour} aria-label={guide.title}>
        <GuideThumbnail guide={guide}/>
        <div>
            <h2>{guide.title}</h2>
            {guide.description && <p>{guide.description}</p>}
        </div>
        <GuideMeta>{guide.time || guide.author}</GuideMeta>
    </GuideLink>
);

const SearchIcon = () => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <circle cx="10" cy="10" r="6"/>
        <path d="m15 15 5 5"/>
    </svg>
);

function GuideSearch({query, onChange}: { query: string; onChange: (value: string) => void }) {
    const input = useRef<HTMLInputElement>(null);
    const toggle = useRef<HTMLButtonElement>(null);
    // Expose a restored filter without opening the phone keyboard on Back or a shared link.
    const [visibility, setVisibility] = useState(query ? 'restored' : 'closed');
    const open = visibility !== 'closed';

    useLayoutEffect(() => {
        if (visibility === 'opened') input.current?.focus();
    }, [visibility]);

    // Keep keystrokes local during deferred navigation, but follow external URL changes.
    useEffect(() => {
        if (input.current && document.activeElement !== input.current) input.current.value = query;
    }, [query]);

    return <>
        <SearchToggle ref={toggle} type="button" aria-controls="guide-search" aria-expanded={open}
                      aria-label={open ? 'Close search' : query ? `Search guides, filtered by ${query}` : 'Search guides'}
                      $filtered={!!query.trim()} onClick={() => {
            setVisibility(open ? 'closed' : 'opened');
        }}>
            {open ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="m6 6 12 12M18 6 6 18"/>
            </svg> : <SearchIcon/>}
        </SearchToggle>
        <Search $open={open}>
            <SearchIcon/>
            <input id="guide-search" ref={input} type="search" aria-label="Search guides" placeholder="Search guides…"
                   defaultValue={query} onChange={event => {
                onChange(event.target.value);
            }}
                   onKeyDown={event => {
                       if (event.key === 'Escape' && open && toggle.current?.offsetWidth) {
                           event.preventDefault();
                           setVisibility('closed');
                           toggle.current.focus();
                       }
                   }}/>
        </Search>
    </>;
}

const GuidesPage = () => {
    const {pathname} = useLocation();
    const path = pathname.replace(/index\.html$/, '').replace(/^\/guides\/?$/, '');
    const result = useGuideDocument(path);
    const guide = typeof result === 'object' ? result : null;
    const layout = useArticle(guide);
    useRecipeMethods(guide?.main);
    const [, refresh] = useState(0);
    const [params, setParams] = useSearchParams();
    const query = params.get('q') ?? '';
    const {guides, status, retry} = useGuides();
    const library = useMemo(() => ({
        path: '/', label: 'Guides', count: guides.length, children: guideTree(guides),
    }), [guides]);
    const requested = params.get('category') ?? '';
    const normalizedQuery = path ? '' : query.trim().toLocaleLowerCase();
    const searching = normalizedQuery !== '';
    const searchText = useMemo(() => searching ? guides.map(guideSearchText) : [], [guides, searching]);
    const {tabs, category, filtered} = useMemo(() =>
            guideResults(guides, library.children, requested, normalizedQuery, searchText),
        [guides, library, requested, normalizedQuery, searchText]);
    const active = category.split('/')[0];
    const details = categoryDetails(category);

    const filterParams = (key: string, value: string) => {
        const next = new URLSearchParams(params);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
    };

    return (
        <div className="guide-layout" ref={layout}>
            <GuideSidebar library={library} category={category} page={path || undefined}
                          sections={guide?.sections}
                          retry={status === 'error' ? retry : undefined}
                          onCategory={path ? undefined : value => {
                              setParams(filterParams('category', value), {replace: true, state: {guideTop: true}});
                          }}/>
            {guide && guide.photoLinks.length > 0 && <GuidePhotos key={path} guide={guide}/>}
            {result === 'standalone' && <StandaloneGuide key={path} path={path}/>}
            {result === 'error' && <Page>
                <EmptyState role="alert">
                    <h1>Couldn't load this guide.</h1>
                    <ActionButton type="button" onClick={() => {
                        retryGuide(path);
                        startTransition(() => {
                            refresh(value => value + 1);
                        });
                    }}>Try again</ActionButton>
                </EmptyState>
            </Page>}
            {!path && <Page $category={details.accent}>
                <VisuallyHidden as="h1">{category ? categoryLabel(category) : 'Guides'}</VisuallyHidden>
                {status === 'loading' && <Intro role="status">Loading guides…</Intro>}
                {status === 'error' && (
                    <EmptyState role="alert">
                        <p>Couldn't load the guide library.</p>
                        <ActionButton type="button" onClick={retry}>Try again</ActionButton>
                    </EmptyState>
                )}
                {status === 'ready' && <>
                    <LibraryTools>
                        <CategoryTabs aria-label="Guide categories" $searching={searching}>
                            {tabs.map(tab => (
                                <Link key={tab.path} to={{search: filterParams('category', tab.path).toString()}}
                                      replace state={{guideTop: true}} aria-current={tab.path === active ? 'page' : undefined}>
                                    <span aria-hidden="true">{categoryDetails(tab.path).emoji}</span>
                                    <span>{tab.label} <small>{tab.count}</small></span>
                                </Link>
                            ))}
                        </CategoryTabs>
                        <GuideSearch query={query} onChange={value => {
                            setParams(filterParams('q', value), {replace: true});
                        }}/>
                    </LibraryTools>
                    <VisuallyHidden role="status">{searching &&
                        <>{filtered.length} {filtered.length === 1 ? 'match' : 'matches'} in {categoryLabel(category)}</>}
                    </VisuallyHidden>
                    {details.intro && <Intro>{details.intro}</Intro>}
                    {filtered.length ? (
                        <GuideList>
                            {filtered.map(guide => (
                                <li key={guide.url}><GuideRow guide={guide}/></li>
                            ))}
                        </GuideList>
                    ) : (
                        <EmptyState>
                            <h2>{query.trim() ? 'Nothing matched that search.' : 'More things to share soon.'}</h2>
                            {searching && <>
                                <p>{tabs.some(tab => tab.count) ? 'Choose another category above to see its matches.' : 'Try a word from the title or description.'}</p>
                                <ActionButton type="button" onClick={() => {
                                    setParams(filterParams('q', ''), {replace: true});
                                }}>Clear search</ActionButton>
                            </>}
                        </EmptyState>
                    )}
                </>}
            </Page>}
        </div>
    );
};

export default GuidesPage;
