import styled from 'styled-components';
import {Link} from 'react-router';
import type {categoryDetails} from '../../pages/guides/guideCatalog';

export const Page = styled.main<{$category?: ReturnType<typeof categoryDetails>['accent']}>`
    --accent: ${({theme, $category}) => theme.colors[$category ?? 'gold']};
    --paper: ${({theme}) => theme.colors.background1};
    --muted: ${({theme}) => theme.colors.muted};
    --line: ${({theme}) => theme.colors.border};
    overflow-wrap: anywhere;
`;

export const Intro = styled.p`
    padding: 1rem .3rem;
    border-bottom: 1px solid var(--line);
    color: var(--muted);
    line-height: 1.5;
    @media (max-width: 650px) { padding: .8rem .125rem; font-size: .95rem; }
`;

export const VisuallyHidden = styled.span`
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
`;

export const LibraryTools = styled.div`
    container-type: inline-size;
    position: sticky;
    top: var(--header-height);
    z-index: 5;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    column-gap: .5rem;
    min-height: var(--guide-toolbar-height);
    background: var(--paper);
    box-shadow: 0 -1px var(--paper);
    border-bottom: 1px solid var(--line);
    svg { width: 1.2rem; height: 1.2rem; flex-shrink: 0; }
    @media print { display: none; }
`;

export const SearchToggle = styled.button<{$filtered: boolean}>`
    display: none;
    @container (max-width: 40rem) { display: grid; }
    place-items: center;
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: 8px;
    color: ${({$filtered}) => $filtered ? 'var(--accent)' : 'inherit'};
    &:hover, &[aria-expanded=true] {
        color: var(--accent);
        background: color-mix(in srgb, var(--accent) 9%, transparent);
    }
    &:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
`;

export const Search = styled.label<{$open: boolean}>`
    display: flex;
    align-items: center;
    gap: .75rem;
    width: min(30%, 16.25rem);
    margin-block: .375rem;
    padding: .35rem .75rem;
    font-size: 1rem;
    @container (max-width: 40rem) {
        display: ${({$open}) => $open ? 'flex' : 'none'};
        width: 100%;
        min-height: 40px;
        margin-bottom: .65rem;
    }
    border: 1px solid ${({theme}) => theme.mode === 'dark' ? '#4a4438' : '#c8baa3'};
    border-radius: 9px;
    background: ${({theme}) => theme.colors.background2};
    input {
        min-width: 0;
        width: 100%;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        outline: none;
    }
    input::placeholder { color: inherit; opacity: 0.6; }
    &:focus-within { outline: 2px solid var(--accent); outline-offset: 2px; }
`;

export const CategoryTabs = styled.nav<{$searching: boolean}>`
    display: flex;
    align-self: stretch;
    flex: 1 1 0%;
    min-width: 0;
    overflow-x: auto;
    scrollbar-width: thin;
    gap: .5rem;
    a {
        display: flex;
        flex: none;
        white-space: nowrap;
        align-items: center;
        justify-content: center;
        gap: .45rem;
        min-height: 44px;
        padding: .55rem .45rem;
        border-radius: .45rem .45rem 0 0;
        color: ${({theme}) => theme.colors.bodyText};
        font-size: 1.1rem;
    }
    small { margin-left: .2rem; color: var(--muted); font: .85rem/1 system-ui, sans-serif; }
    a:hover { background: ${({theme}) => theme.colors.background2}; }
    a[aria-current] {
        color: var(--accent);
        background: color-mix(in srgb, var(--accent) 9%, transparent);
        box-shadow: inset 0 -3px var(--accent);
        small { color: inherit; }
    }
    a:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
    @container (max-width: 46rem) {
        gap: .25rem;
        a { font-size: 1rem; gap: .3rem; }
    }
    @container (max-width: 30rem) {
        a { flex: 1 0 auto; padding-inline: .15rem; gap: .2rem; font-size: .95rem; }
        small { margin-left: 0; font-size: .75rem; }
    }
    @container (max-width: 24rem) {
        small { display: ${({$searching}) => $searching ? 'inline' : 'none'}; }
        a { flex-direction: ${({$searching}) => $searching ? 'column' : 'row'}; gap: .1rem; padding-block: .35rem; }
    }
    @container (max-width: 21rem) {
        a { flex-direction: column; gap: .1rem; font-size: .9rem; padding-block: .35rem; }
    }
`;

export const GuideList = styled.ul`
    container-type: inline-size;
    list-style: none;
    li { border-bottom: 1px solid var(--line); }
`;

export const GuideLink = styled(Link)<{$colour: string}>`
    --accent: color-mix(in srgb, ${({$colour}) => $colour} ${({theme}) => theme.mode === 'dark' ? '76%, white' : '54%, black'});
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) clamp(8rem, 19%, 10.5rem) auto;
    align-items: center;
    gap: .35rem 1rem;
    padding: .875rem .625rem;
    scroll-margin-top: calc(var(--header-height) + var(--guide-toolbar-height));
    h2 { font-size: 1.35rem; font-weight: 400; line-height: 1.2; }
    p {
        margin-top: .25rem;
        color: var(--muted);
        line-height: 1.4;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        overflow: hidden;
    }
    > svg { width: 1.15rem; height: 1.15rem; color: var(--muted); }
    &:hover, &:focus-visible {
        background: color-mix(in srgb, var(--accent) 7%, transparent);
        > svg { color: var(--accent); }
    }
    &:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
    @media (prefers-reduced-motion: no-preference) { transition: background-color .16s ease; }
    @container (max-width: 40rem) {
        grid-template-columns: auto minmax(0, 1fr);
        column-gap: .75rem;
        padding-inline: 0;
        h2 { font-size: 1.15rem; }
        p { font-size: .95rem; }
        > svg { display: none; }
    }
`;

export const Thumbnail = styled.span`
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    place-items: center;
    width: 108px;
    aspect-ratio: 3 / 2;
    overflow: hidden;
    border-radius: 8px;
    color: var(--accent);
    background: color-mix(in srgb, var(--accent) 10%, transparent);
    img { width: 100%; height: 100%; object-fit: cover; }
    svg { width: 32%; }
    @container (max-width: 40rem) { width: 72px; grid-row: span 2; }
`;

export const GuideMeta = styled.span`
    text-align: right;
    color: var(--accent);
    font-size: .93rem;
    line-height: 1.4;
    @container (max-width: 40rem) {
        text-align: left;
        font-size: .875rem;
    }
`;

export const EmptyState = styled.div`
    padding: 4rem 1rem;
    text-align: center;
    h2 { font-size: 1.8rem; font-weight: 400; }
    p { margin: 1rem 0 1.5rem; line-height: 1.6; opacity: 0.75; }
`;

export const ActionButton = styled.button`
    min-height: 44px;
    padding: 0.65rem 1rem;
    border: 1px solid var(--accent);
    border-radius: 8px;
    color: ${({theme}) => theme.colors.text};
    &:hover { background: color-mix(in srgb, var(--accent) 12%, transparent); }
    &:focus-visible { outline: 3px solid var(--accent); outline-offset: 3px; }
`;
