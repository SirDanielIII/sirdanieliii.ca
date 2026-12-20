import styled from 'styled-components';

export const Sidebar = styled.nav`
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
        padding-top: 2rem;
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
        padding: .8rem .75rem 2rem 1rem;
    }
    ul { list-style: none; margin: .3rem 0 .6rem .75rem; padding-left: .45rem; border-left: 1px solid ${({theme}) => theme.colors.border}; }
    .sections {
        margin-left: .83rem;
        font-family: 'Noto Canada Emoji', system-ui, sans-serif;
        font-size: .86rem;
        color: ${({theme}) => theme.colors.muted};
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
        padding: .55rem .7rem;
        cursor: pointer;
        background: transparent;
        overflow-wrap: anywhere;
    }
    a:not([aria-current]):hover, button:hover {
        background: ${({theme}) => theme.mode === 'dark' ? '#ffffff10' : '#00000009'};
    }
    a:focus-visible, button:focus-visible { outline: 2px solid ${({theme}) => theme.colors.gold}; }
    .site-info {
        display: flex;
        flex: none;
        align-items: center;
        justify-content: space-between;
        gap: .5rem;
        padding: .35rem .7rem 1rem;
        border-bottom: 1px solid ${({theme}) => theme.colors.border};
        margin-inline: 1rem 1.25rem;
        color: ${({theme}) => theme.colors.muted};
        font-size: .82rem;
        text-align: right;
    }
    .group, .toggle { font-weight: 600; }
    .group span, .toggle span { font-size: .85rem; opacity: .75; }
    .group { display: flex; align-items: center; }
    .group > :last-child { min-width: 0; }
    .group > button:first-child { width: auto; padding-inline: .45rem; flex-shrink: 0; }
    .group > button[aria-expanded=true] svg { transform: rotate(90deg); }
    .toggle { display: none; }
    @media (max-width: 960px) {
        position: static;
        width: auto;
        padding: .4rem .75rem;
        border-right: none;
        border-bottom: 1px solid ${({theme}) => theme.colors.border};
        .toggle { display: flex; }
        #guide-panel:not(.open) { display: none; }
        #guide-panel {
            height: auto;
            max-height: calc(100dvh - var(--header-height) - 4rem);
            padding-top: .5rem;
        }
        .site-info { margin-inline: 0; }
        #guide-tree {
            scrollbar-gutter: auto;
            padding: .8rem 0 .5rem;
        }
    }
    @media print { display: none; }
`;

export const PageRow = styled.div<{$colour: string}>`
    --link-accent: color-mix(in srgb, ${({$colour}) => $colour} ${({theme}) => theme.mode === 'dark' ? '88%, white' : '54%, black'});
    --marker-column: 1.8rem;
    display: flex;
    border-radius: 6px;
    &:has(a[aria-current='page']) {
        color: var(--link-accent);
        background: color-mix(in srgb, currentColor 11%, transparent);
    }
    a { flex: 1; min-width: 0; padding-inline-start: 0; }
    a:only-child { padding-inline-start: var(--marker-column); }
    button { flex: 0 0 var(--marker-column); padding-inline: 0; justify-content: center; }
    button::before {
        content: '';
        width: .55rem;
        height: .55rem;
        background: var(--link-accent);
        clip-path: polygon(0 0, 100% 50%, 0 100%);
    }
    button[aria-expanded=true]::before { transform: rotate(90deg); }
    @media (prefers-reduced-motion: no-preference) {
        button::before { transition: transform .16s ease; }
    }
`;
