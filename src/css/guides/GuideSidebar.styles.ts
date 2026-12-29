import styled from 'styled-components';
import {guideAccent} from '../theme';
import type {categoryDetails} from '../../pages/guides/guideCatalog';

export const Sidebar = styled.nav`
    --toggle-width: 2.125rem;
    --hover: color-mix(in srgb, ${({theme}) => theme.colors.bodyText} 7%, transparent);
    position: fixed;
    top: var(--header-height);
    bottom: 0;
    left: var(--guide-inset);
    width: var(--sidebar-width);
    border-right: 1px solid ${({theme}) => theme.colors.border};
    color: ${({theme}) => theme.colors.bodyText};
    font: .94rem/1.45 system-ui, sans-serif;
    #guide-panel {
        display: flex;
        flex-direction: column;
        height: 100%;
    }
    #guide-tree {
        flex: 1 1 auto;
        min-height: 0;
        overflow-y: auto;
        overflow-anchor: none;
        overscroll-behavior-y: contain;
        scrollbar-gutter: stable;
        scrollbar-width: thin;
        scrollbar-color: ${({theme}) => theme.colors.muted} transparent;
        padding: .5rem .5rem 2rem .625rem;
    }
    #guide-tree > .group { font-size: 1rem; color: ${({theme}) => theme.colors.gold}; }
    ul {
        list-style: none;
        margin: .125rem 0 .4rem calc(var(--toggle-width) / 2);
        padding-left: .25rem;
        border-left: 1px solid ${({theme}) => theme.colors.border};
    }
    .sections {
        margin-left: .375rem;
        font-family: 'Noto Canada Emoji', system-ui, sans-serif;
        font-size: .86rem;
        color: ${({theme}) => theme.colors.muted};
    }
    .sections a[aria-current='location'] {
        color: ${({theme}) => theme.colors.bodyText};
        background: var(--hover);
        box-shadow: inset 2px 0 var(--guide-colour);
    }
    a, button {
        border: none;
        border-radius: 6px;
        text-decoration: none;
        display: flex;
        align-items: center;
        justify-content: space-between;
        width: 100%;
        gap: .6rem;
        font: inherit;
        text-align: left;
        color: inherit;
        padding: .45rem .65rem;
        cursor: pointer;
        background: transparent;
        overflow-wrap: anywhere;
    }
    @media (hover: hover) {
        .sections > :hover, .toggle:hover, #guide-tree > button:hover {
            background: var(--hover);
            color: ${({theme}) => theme.colors.bodyText};
        }
    }
    a:focus-visible, button:focus-visible { outline: 2px solid ${({theme}) => theme.colors.blue}; outline-offset: -2px; }
    .site-info {
        display: flex;
        flex: none;
        align-items: center;
        justify-content: space-between;
        gap: .5rem;
        min-height: var(--guide-toolbar-height);
        padding: .375rem .5rem;
        border-bottom: 1px solid ${({theme}) => theme.colors.border};
        margin-inline: .75rem 1rem;
        color: ${({theme}) => theme.colors.muted};
        font-size: .82rem;
        text-align: right;
    }
    .site-info > span { color: ${({theme}) => theme.colors.green}; border-color: currentColor; }
    .group, .toggle { font-weight: 600; }
    .group > :last-child > span:last-child, .toggle span { font-size: .85rem; color: ${({theme}) => theme.colors.muted}; }
    .toggle { display: none; }
    @media (max-width: 960px) {
        --toggle-width: 2.625rem;
        position: static;
        width: auto;
        padding: 0 .5rem;
        border-right: none;
        border-bottom: 1px solid ${({theme}) => theme.colors.border};
        :root[data-guide] & {
            position: sticky;
            bottom: auto;
            z-index: 5;
            background: var(--paper);
        }
        :root[data-guide] & #guide-panel.open {
            position: absolute;
            inset: 100% 0 auto;
            padding-inline: .5rem;
            background: var(--paper);
            border-bottom: 1px solid ${({theme}) => theme.colors.border};
        }
        .toggle { display: flex; min-height: calc(var(--guide-toolbar-height) - 1px); }
        #guide-panel:not(.open) { display: none; }
        #guide-panel {
            height: auto;
            max-height: calc(100dvh - var(--header-height) - var(--guide-toolbar-height));
        }
        .site-info { margin-inline: 0; }
        #guide-tree {
            scrollbar-gutter: auto;
            padding: .4rem 0 .5rem;
        }
        #guide-tree :is(a, button) { min-height: 2.625rem; }
        #guide-categories { margin-left: .625rem; padding-left: .125rem; }
    }
    @media print { display: none; }
`;

export const PageRow = styled.div<{ $colour?: string; $category?: ReturnType<typeof categoryDetails>['accent'] }>`
    --row-colour: ${({$colour, $category, theme}) => $colour ? guideAccent($colour) : theme.colors[$category ?? 'gold']};
    --row-accent: color-mix(in srgb, var(--row-colour) ${({theme}) => theme.mode === 'dark' ? '68%, var(--guide-white)' : '48%, var(--guide-black)'});
    display: flex;
    border-radius: 6px;
    margin-block: .125rem;
    > :last-child {
        flex: 1;
        min-width: 0;
        padding-inline-start: .25rem;
    }
    > :only-child { padding-inline-start: calc(var(--toggle-width) + .25rem); }
    > button[aria-expanded] {
        flex: 0 0 var(--toggle-width);
        justify-content: center;
        padding-inline: 0;
        color: var(--row-accent);
    }
    &.group { --row-accent: var(--row-colour); }
    &.group > button[aria-expanded] { color: inherit; }
    &.group > :focus-visible { outline-color: var(--row-colour); }
    button[aria-expanded] svg { width: 22px; height: 22px; padding: 3px; border-radius: 4px; }
    button[aria-expanded=true] svg { transform: rotate(90deg); }
    @media (hover: hover) {
        &:hover { background: var(--hover); }
        button[aria-expanded]:hover svg { background: var(--hover); }
    }
    &:has(> [aria-current='page']) {
        color: var(--row-accent);
        font-weight: 600;
        background: color-mix(in srgb, var(--row-accent) 12%, transparent);
        box-shadow: inset 3px 0 var(--row-colour);
        @media (hover: hover) {
            &:hover { background: color-mix(in srgb, var(--row-accent) 18%, transparent); }
        }
    }
    @media (prefers-reduced-motion: no-preference) {
        svg { transition: transform .16s ease; }
    }
`;
