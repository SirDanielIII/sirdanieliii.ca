import {startTransition, useEffect, useMemo, useRef, useState} from 'react';
import GuideSidebar from './GuideSidebar';
import {Link, useLocation, useSearchParams} from 'react-router';
import {CategoryLinks, GuideBreadcrumbs, GuidePhotos, StandaloneGuide} from './GuideSite';
import {retryGuide, useArticle, useGuideDocument} from './guideDocument';
import {categoryLabel, guideCardTags, guideSearchText, inCategory, type Guide} from './guideCatalog';
import {useGuides} from './guides';
import {
    Page, Intro, LibraryTools, Search, ResultCount,
    Grid, GuideLink, CardBody, CardCategory, Tags, CardFooter, EmptyState, ActionButton,
} from '../../css/guides/GuidesPage.styles';

const GuideCard = ({guide, first}: {guide: Guide; first: boolean}) => (
    <GuideLink to={guide.url} $colour={guide.colour} aria-label={guide.title} $wide={first && !!guide.cover}>
        {guide.cover && <img src={guide.cover} alt="" loading={first ? 'eager' : 'lazy'}/>}
        <CardBody>
            <CardCategory>
                {categoryLabel(guide.category)}
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M4 4h6a3 3 0 0 1 3 3v14a4 4 0 0 0-4-3H4V4Zm16 0h-4a3 3 0 0 0-3 3v14a4 4 0 0 1 4-3h3V4Z"/></svg>
            </CardCategory>
            <h2>{guide.title}</h2>
            <p>{guide.description}</p>
            {guide.tags.length > 0 && (
                <Tags aria-label="Tags">{guideCardTags(guide).map(tag => <li key={tag}>{tag}</li>)}</Tags>
            )}
            <CardFooter>
                <span>{guide.time || guide.author}</span>
                <span>{inCategory(guide, 'recipes') ? 'Read recipe' : 'Read guide'} ↗</span>
            </CardFooter>
        </CardBody>
    </GuideLink>
);

const GuidesPage = () => {
    const {pathname} = useLocation();
    const path = pathname.replace(/index\.html$/, '').replace(/^\/guides\/?$/, '');
    const result = useGuideDocument(path);
    const guide = typeof result === 'object' ? result : null;
    const layout = useArticle(guide);
    const [, refresh] = useState(0);
    const [params, setParams] = useSearchParams();
    const query = params.get('q') ?? '';
    const searchInput = useRef<HTMLInputElement>(null);
    const {guides, status, retry} = useGuides();
    const requested = params.get('category') ?? '';
    const category = requested && guides.some(guide => inCategory(guide, requested)) ? requested : '';
    const normalizedQuery = path ? '' : query.trim().toLocaleLowerCase();
    const searching = normalizedQuery !== '';
    const searchText = useMemo(() => searching ? guides.map(guideSearchText) : [], [guides, searching]);
    const filtered = useMemo(() => {
        if (path || (!category && !normalizedQuery)) return guides;
        return guides.filter((guide, index) => inCategory(guide, category)
            && (!normalizedQuery || searchText[index].includes(normalizedQuery)));
    }, [category, normalizedQuery, guides, path, searchText]);

    // URL navigation can be deferred by the router. Let the input retain keystrokes
    // while focused, and synchronize it for external navigation/reset when unfocused.
    useEffect(() => {
        if (searchInput.current && document.activeElement !== searchInput.current) {
            searchInput.current.value = query;
        }
    }, [query]);

    const updateFilter = (key: string, value: string) => {
        const next = new URLSearchParams(params);
        if (value) next.set(key, value);
        else next.delete(key);
        setParams(next, {replace: true});
    };

    return (
        <div className="guide-layout" ref={layout}>
            <GuideSidebar guides={guides} category={category} page={path || undefined}
                sections={guide?.sections}
                retry={status === 'error' ? retry : undefined}
                onCategory={path ? undefined : value => { updateFilter('category', value); }}/>
            {guide && <GuideBreadcrumbs guide={guide}/>}
            {guide && guide.photoLinks.length > 0 && <GuidePhotos key={path} guide={guide}
                photos={guides.find(entry => entry.url === path)?.photos}/>}
            {result === 'standalone' && <StandaloneGuide key={path} path={path}/>}
            {result === 'error' && <Page>
                <EmptyState role="alert">
                    <h1>Couldn’t load this guide.</h1>
                    <ActionButton type="button" onClick={() => {
                        retryGuide(path);
                        startTransition(() => { refresh(value => value + 1); });
                    }}>Try again</ActionButton>
                </EmptyState>
            </Page>}
            {!path && <Page>
                <LibraryTools className="toolbar" aria-label="Guide tools">
                    <h1 className="breadcrumbs">
                        <Link to="/guides/">Guides</Link>
                        {category && <CategoryLinks folders={category.split('/')}/>}
                    </h1>
                    {status === 'loading' && <ResultCount role="status">Loading guides…</ResultCount>}
                    {status === 'ready' && <>
                        <ResultCount role="status">{filtered.length} {filtered.length === 1 ? 'guide' : 'guides'}</ResultCount>
                        <Search>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg>
                            <input ref={searchInput} type="search" aria-label="Search guides" placeholder="Search guides…" defaultValue={query} onChange={event => { updateFilter('q', event.target.value); }}/>
                        </Search>
                    </>}
                </LibraryTools>
                {!category && <Intro>Family recipes, things I’ve figured out, and whatever else is worth sharing.</Intro>}
                {status === 'error' && (
                    <EmptyState role="alert">
                        <p>Couldn’t load the guide library.</p>
                        <ActionButton type="button" onClick={retry}>Try again</ActionButton>
                    </EmptyState>
                )}
                {status === 'ready' && <>
                    {filtered.length ? (
                        <Grid>
                            {filtered.map((guide, index) => (
                                <GuideCard key={guide.url} guide={guide} first={index === 0}/>
                            ))}
                        </Grid>
                    ) : (
                        <EmptyState>
                            <h2>{query.trim() ? 'Nothing matched that search.' : 'More things to share soon.'}</h2>
                            <p>{query.trim() ? 'Try another title, topic, or tag.' : 'There aren’t any entries in this category yet. Have a look at the rest of the collection.'}</p>
                            <ActionButton type="button" onClick={() => { setParams({}); }}>Show all guides</ActionButton>
                        </EmptyState>
                    )}
                </>}
            </Page>}
        </div>
    );
};

export default GuidesPage;
