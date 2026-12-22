import styled from 'styled-components';
import {monochromeIcon} from '../icon.styles';
import type {CardPalette} from './ProjectCard.styles';

export const ProjectDialog = styled.dialog<{ $palette: CardPalette }>`
    --edge: ${({$palette}) => $palette.border};
    --pink: ${({theme}) => theme.colors.pink};
    --blue: ${({theme}) => theme.colors.blue};
    --violet: ${({theme}) => theme.colors.violet};
    --sidebar: clamp(19rem, 24vw, 22rem);
    margin: auto;
    width: min(26rem, 94vw);
    max-width: 96vw;
    max-height: 94dvh;
    border: 4px solid var(--edge);
    background: ${({$palette}) => $palette.background};
    color: ${({theme}) => theme.colors.bodyText};
    box-shadow: 0 1rem 4rem #0008;
    &::backdrop { background: #090713dc; }
    &[open][data-player='true'] {
        display: grid;
        grid-template-columns: minmax(0, 1fr) var(--sidebar);
        width: min(96vw, 106rem, calc((94dvh - 4rem) * 16 / 9 + var(--sidebar)));
    }
    button {
        border: none;
        color: inherit;
    }
    a, button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;
        min-height: 44px;
    }
    :is(a, button):focus-visible {
        outline: 3px solid var(--blue);
        outline-offset: 2px;
    }
    svg {
        width: 1.35rem;
        height: 1.35rem;
        stroke: currentColor;
        fill: none;
        stroke-width: 2.5;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    .player {
        display: grid;
        grid-template-rows: 1fr auto;
        min-width: 0;
        background: #11111b;
        border-right: 3px solid var(--edge);
    }
    iframe {
        display: block;
        width: 100%;
        aspect-ratio: 16 / 9;
        align-self: center;
        border: none;
    }
    .player-controls {
        display: flex;
        justify-content: space-between;
        gap: 0.5rem;
        padding: 0.25rem 1rem;
        border-top: 2px solid var(--edge);
        background: ${({theme}) => theme.colors.background2};
    }
    .player-controls a { color: var(--blue); }
    .player-controls button { color: var(--violet); }
    .player-controls :is(a, button) {
        text-decoration: underline transparent;
        text-underline-offset: 0.25rem;
    }
    .player-controls :is(a, button):hover { text-decoration-color: currentColor; }

    aside {
        display: flex;
        flex-direction: column;
        padding: 1.25rem;
        gap: 1rem;
        overflow-wrap: anywhere;
        max-height: calc(94dvh - 8px);
        overflow-y: auto;
    }
    .project-meta {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding-bottom: 1rem;
        border-bottom: 2px solid var(--edge);
    }
    .project-meta img { width: 3.5rem; height: 3.5rem; object-fit: contain; }
    .project-meta strong {
        display: block;
        font: 1.25rem/1.3 ${({theme}) => theme.fonts.demi};
        color: ${({$palette}) => $palette.version};
    }
    time { font-size: 0.95rem; }
    [data-viewer-close] {
        margin-left: auto;
        align-self: flex-start;
        min-width: 44px;
        color: var(--pink);
        border: 2px solid var(--pink);
        border-radius: 0.5rem;
    }
    [data-viewer-close]:hover {
        background: var(--pink);
        color: ${({$palette}) => $palette.background};
    }
    h2 {
        font: clamp(1.45rem, 1.8vw, 1.7rem)/1.15 ${({theme}) => theme.fonts.demi};
        color: var(--violet);
    }
    p { font-size: 1.1rem; line-height: 1.45; }
    aside > hr {
        margin: 0;
        border: 0;
        border-top: 1px solid var(--edge);
    }
    /* Reserve up to the usual player height without sizing the row to expanded controls. */
    &[data-player='true'] .grouped-sidebar {
        contain: size;
        min-height: min(50rem, calc(94dvh - 8px));
    }
    .game-controls {
        border-top: 2px solid var(--edge);
        padding-top: 0.9rem;
    }
    .game-controls h3 {
        font: 1.2rem/1.2 ${({theme}) => theme.fonts.demi};
        color: var(--violet);
        margin-bottom: 0.65rem;
    }
    .game-controls summary {
        padding: 0.75rem 0;
        cursor: pointer;
        color: ${({$palette}) => $palette.accent};
        font: 1.05rem/1.25 ${({theme}) => theme.fonts.demi};
    }
    .game-controls details dl { padding-bottom: 0.9rem; }
    .game-controls details dd { flex-shrink: 0; max-width: 50%; }
    .game-controls dl {
        display: grid;
        gap: 0.45rem;
    }
    .game-controls dl > div {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
    }
    .game-controls dd {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-end;
        gap: 0.35rem;
        margin: 0;
    }
    .game-controls kbd {
        display: block;
        min-width: 1.8rem;
        padding: 0.15rem 0.45rem;
        text-align: center;
        font: 1rem/1.2 ${({theme}) => theme.fonts.demi};
        background: ${({theme}) => theme.colors.background2};
        border: 1px solid var(--edge);
        border-bottom-width: 3px;
        border-radius: 0.35rem;
    }
    .project-note { font-size: 1rem; color: ${({$palette}) => $palette.description}; }
    .project-links {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
        margin-top: auto;
        padding: 0.5rem 0 0.25rem;
    }
    .project-links a {
        flex: 1 1 7rem;
        font-family: ${({theme}) => theme.fonts.demi};
        background: ${({theme}) => theme.colors.background2};
        border: 2px solid var(--edge);
        border-radius: 0.75rem;
        box-shadow: 0 4px var(--edge);
    }
    .project-links img { width: 1.35rem; height: 1.35rem; ${monochromeIcon} }
    .project-links a[download] {
        color: ${({theme}) => theme.colors.background2};
        background: var(--blue);
    }
    .project-links a[download] img { filter: ${({theme}) => theme.mode === 'dark' ? 'none' : 'invert(1)'}; }
    @media (prefers-reduced-motion: no-preference) {
        .player-controls :is(a, button) { transition: text-decoration-color 180ms ease; }
        [data-viewer-close] { transition: color 180ms ease, background-color 180ms ease; }
        .project-links a {
            transition: translate 200ms ease-out, box-shadow 200ms ease-out;
        }
        .project-links a:hover { translate: 0 -2px; box-shadow: 0 6px var(--edge); }
        .project-links a:active {
            translate: 0 3px;
            box-shadow: 0 1px var(--edge);
            transition-duration: 80ms;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .project-links a:hover { border-color: var(--violet); }
    }

    @media (width < 40rem), (width < 60rem) and (orientation: portrait) {
        &[open][data-player='true'] { grid-template-columns: minmax(0, 1fr); width: 96vw; }
        &[data-player='true'] .grouped-sidebar { contain: none; min-height: auto; }
        .player { border-right: none; border-bottom: 3px solid var(--edge); }
        aside { max-height: none; }
    }
    @media (max-width: 60rem), (max-height: 30rem) {
        aside { gap: 0.75rem; padding: 1rem; }
        .project-meta { padding-bottom: 0.75rem; }
        .player-controls { padding: 0 0.5rem; font-size: 0.9rem; }
        .player-controls :is(a, button) { gap: 0.3rem; }
    }
`;
