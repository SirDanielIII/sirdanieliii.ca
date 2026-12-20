import styled from 'styled-components';
import {Link} from 'react-router';

export const Page = styled.main`
    overflow-wrap: anywhere;
`;

export const Intro = styled.div`
    max-width: 44rem;
    margin-bottom: 1.6rem;
    h1 {
        color: ${({theme}) => theme.mode === 'dark' ? theme.colors.highlight5 : '#85601e'};
        font-size: clamp(2.5rem, 5vw, 3.5rem);
        font-weight: 400;
        letter-spacing: 0.02em;
    }
    p { margin-top: .55rem; font-size: 1.15rem; line-height: 1.6; opacity: 0.8; }
`;

export const LibraryTools = styled.div`
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 1.25rem;
    padding: 1.25rem 0;
    border-block: 1px solid ${({theme}) => theme.mode === 'dark' ? '#35332c' : '#ddd7cc'};
`;

export const Search = styled.label`
    display: flex;
    align-items: center;
    gap: 0.75rem;
    width: min(100%, 23rem);
    padding: 0.75rem 1rem;
    border: 1px solid ${({theme}) => theme.mode === 'dark' ? '#4a4438' : '#c8baa3'};
    border-radius: 9px;
    background: ${({theme}) => theme.colors.background2};
    svg { width: 1.2rem; height: 1.2rem; flex-shrink: 0; }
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
    &:focus-within { outline: 3px solid ${({theme}) => theme.colors.highlight5}; outline-offset: 3px; }
`;

export const ResultCount = styled.p`
    margin: 0;
    font-size: 0.95rem;
    opacity: 0.7;
`;

export const Grid = styled.div`
    display: grid;
    margin-top: 1.6rem;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1.5rem;
    @media (max-width: 650px) { grid-template-columns: minmax(0, 1fr); }
`;

export const GuideLink = styled(Link)<{$wide: boolean; $colour: string}>`
    --accent: color-mix(in srgb, ${({$colour}) => $colour} ${({theme}) => theme.mode === 'dark' ? '88%, white' : '54%, black'});

    display: flex;
    flex-direction: column;
    min-width: 0;
    overflow: hidden;
    img { width: 100%; height: 13rem; object-fit: cover; }
    @media (min-width: 651px) {
        ${({$wide}) => $wide && `
            grid-column: span 2;
            flex-direction: row;
            img { width: 42%; height: auto; max-height: 24rem; }
        `}
    }
    border: 1px solid color-mix(in srgb, var(--accent) 24%, transparent);
    border-radius: 14px;
    background: color-mix(in srgb, var(--accent) 6%, ${({theme}) => theme.colors.background2});
    transition: transform 0.2s ease, border-color 0.2s ease;
    h2 { margin-top: 1rem; font-size: 1.8rem; font-weight: 400; line-height: 1.3; overflow-wrap: anywhere; }
    p { margin: 0.9rem 0 1.25rem; line-height: 1.65; opacity: 0.8; }
    &:hover { transform: translateY(-4px); border-color: var(--accent); }
    &:focus-visible { outline: 3px solid var(--accent); outline-offset: 4px; }
    @media (prefers-reduced-motion: reduce) { transition: none; &:hover { transform: none; } }
`;

export const CardBody = styled.div`
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
    padding: clamp(1.25rem, 2.5vw, 1.75rem);
    overflow-wrap: anywhere;
`;

export const CardCategory = styled.span`
    display: flex;
    justify-content: space-between;
    align-items: center;
    color: var(--accent);
    font-size: 0.8rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    svg { width: 1.5rem; height: 1.5rem; }
`;

export const Tags = styled.ul`
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    list-style: none;
    li {
        padding: 0.25rem 0.55rem;
        border-radius: 5px;
        background: color-mix(in srgb, var(--accent) 12%, transparent);
        font-size: 0.8rem;
        line-height: 1.4;
    }
`;

export const CardFooter = styled.div`
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    margin-top: auto;
    padding-top: 1.5rem;
    span:first-child { font-size: 0.85rem; opacity: 0.65; }
    span:last-child { color: var(--accent); }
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
    border: 1px solid ${({theme}) => theme.colors.highlight5};
    border-radius: 8px;
    color: ${({theme}) => theme.colors.text};
    &:hover { background: ${({theme}) => theme.colors.highlight5}; color: #2a2113; }
    &:focus-visible { outline: 3px solid ${({theme}) => theme.colors.highlight5}; outline-offset: 3px; }
`;
