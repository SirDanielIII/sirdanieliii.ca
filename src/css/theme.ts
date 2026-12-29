import type {PortfolioMedium} from '../pages/portfolio/shared/portfolio';

export interface PortfolioPalette {
    accent: string;
    accentHover: string;
    accentSubtle: string;
    onAccent: string;
    border: string;
    controlBorder: string;
    focus: string;
    surface: string;
    muted: string;
}

// Viewer surfaces follow the site mode; each medium still supplies its own accents.
export interface PortfolioViewerTheme {
    surface: string;
    sidebarSurface: string;
    backdrop: string;
    shadow: string;
    closeHoverSurface: string;
}

const fonts = {
    regular: "'BRLNSR', sans-serif",
    demi: "'BRLNSD', sans-serif",
    bold: "'BRLNSB', sans-serif",
};

const highlights = {
    highlight1: '#f50057',
    highlight2: '#38C4E7',
    highlight3: '#AA9EEA',
    highlight4: '#3FD49A',
    highlight5: '#E9C683',
};

// Mode-aware text and accents shared across pages. The brighter brand highlights stay separate.
const lightPalette = {
    bodyText: '#232129', muted: '#66616d', border: '#dad5df',
    pink: '#b51c54', blue: '#11677d', violet: '#705397', green: '#22674e', gold: '#88601b', peach: '#a24320',
    violetSoft: '#eee7f5', greenSoft: '#e4f0e9', greenBorder: '#567566',
    merchAccent: '#16784f', merchBorder: '#dedede', guideSearchBorder: '#c8baa3',
};

const darkPalette: typeof lightPalette = {
    bodyText: '#e0dfe4', muted: '#aaa5b1', border: '#343039',
    pink: '#ff8ab0', blue: '#73cfe5', violet: '#c4b3ef', green: '#80cbb4', gold: highlights.highlight5, peach: '#ff926b',
    violetSoft: '#30253d', greenSoft: '#20392f', greenBorder: '#688f7e',
    merchAccent: highlights.highlight4, merchBorder: '#353535', guideSearchBorder: '#4a4438',
};

export interface AppTheme {
    mode: 'light' | 'dark';
    colors: typeof lightPalette & typeof highlights & {
        greenFill: string;
        background1: string;
        background2: string;
        text: string;
        sectionCard: string;
        header: string;
        footer: string;
        themeButton: string;
    };
    fonts: typeof fonts;
    portfolio: Record<PortfolioMedium, PortfolioPalette>;
    portfolioViewer: PortfolioViewerTheme;
    // Shared header and overview surfaces. Collection pages select a palette by medium.
    portfolioBase: Pick<PortfolioPalette, 'accent' | 'muted' | 'border' | 'surface'>;
}

// Edit the medium palettes here; they share semantic tokens and the existing ThemeProvider.
// Photography uses green, Videography blue, and Short Films violet in both site modes.
export const lightTheme: AppTheme = {
    mode: 'light',
    colors: {
        ...lightPalette,
        greenFill: darkPalette.green,
        background1: '#F7F7F7',
        background2: '#FFFFFF',
        text: '#000000',
        ...highlights,
        sectionCard: '#F2F2F2',
        header: '#FFFFFF',
        footer: '#FFFFFF',
        themeButton: '#282828',
    },
    fonts,
    portfolio: {
        photography: {
            accent: lightPalette.green, accentHover: '#164b38', accentSubtle: lightPalette.greenSoft, onAccent: '#ffffff',
            border: '#cedcd4', controlBorder: lightPalette.greenBorder, focus: lightPalette.green, surface: '#ecf1ee', muted: '#54645b',
        },
        videography: {
            accent: lightPalette.blue, accentHover: '#0c4b5c', accentSubtle: '#e3eff4', onAccent: '#ffffff',
            border: '#ccdae1', controlBorder: '#57727e', focus: lightPalette.blue, surface: '#ebf1f4', muted: '#53626b',
        },
        'short-films': {
            accent: lightPalette.violet, accentHover: '#50346f', accentSubtle: lightPalette.violetSoft, onAccent: '#ffffff',
            border: '#dad2e3', controlBorder: '#7a688b', focus: lightPalette.violet, surface: '#f0ecf4', muted: lightPalette.muted,
        },
    },
    portfolioBase: {
        accent: lightPalette.violet, muted: lightPalette.muted, border: lightPalette.border, surface: '#efecf2',
    },
    portfolioViewer: {
        surface: '#ffffff', sidebarSurface: '#ffffff', backdrop: '#000000ee',
        shadow: '0 16px 64px #14231c26',
        // A subtle red tint gives Close the same restrained hover treatment as category filters.
        closeHoverSurface: '#fde5ed',
    },
};

export const darkTheme: AppTheme = {
    mode: 'dark',
    colors: {
        ...darkPalette,
        greenFill: lightPalette.green,
        background1: '#121212',
        background2: '#141414',
        text: '#D9D9D9',
        ...highlights,
        sectionCard: '#2F334D',
        header: '#121212',
        footer: '#000000',
        themeButton: '#FFFFFF',
    },
    fonts,
    portfolio: {
        photography: {
            accent: darkPalette.green, accentHover: '#a4dfcc', accentSubtle: darkPalette.greenSoft, onAccent: '#10271e',
            border: '#344c40', controlBorder: darkPalette.greenBorder, focus: '#9cdec7', surface: '#1b2420', muted: '#a6b8ae',
        },
        videography: {
            accent: darkPalette.blue, accentHover: '#a2e2f2', accentSubtle: '#19313b', onAccent: '#102630',
            border: '#304a57', controlBorder: '#648b9b', focus: '#9bdff0', surface: '#19242b', muted: '#a5b5c0',
        },
        'short-films': {
            accent: darkPalette.violet, accentHover: '#ddd0ff', accentSubtle: darkPalette.violetSoft, onAccent: '#241a31',
            border: '#493b56', controlBorder: '#8b7b9d', focus: '#dbcaff', surface: '#241e2b', muted: '#b5aabb',
        },
    },
    portfolioBase: {
        accent: darkPalette.violet, muted: darkPalette.muted, border: darkPalette.border, surface: '#1d1b20',
    },
    portfolioViewer: {
        surface: '#141414', sidebarSurface: '#141414', backdrop: '#000000ee',
        shadow: '0 16px 64px #00000052',
        closeHoverSurface: '#2b141c',
    },
};

// Guide metadata names a swatch. The catalogue, sidebar and static article all use the same value.
export const guideAccents = new Map([
    ['gold', highlights.highlight5],
    ['pink', highlights.highlight1],
    ['peach', darkPalette.peach],
    ['blue', '#58adff'],
    ['teal', '#55cabb'],
    ['violet', '#c4a2ff'],
]);

export function guideAccent(name: string) {
    return guideAccents.get(name) ?? highlights.highlight5;
}

// Vite publishes these as --guide-* properties for standalone HTML. Pairs are [light, dark].
export const guidePalette: Record<string, string | [string, string]> = {
    white: lightTheme.colors.background2,
    black: lightTheme.colors.text,
    paper: ['#faf9f6', darkTheme.colors.background1],
    ink: [lightPalette.bodyText, lightTheme.colors.background2],
    text: ['#37332e', '#d7d3ce'],
    muted: ['#686055', '#bdb4a7'],
    border: [lightPalette.border, darkPalette.border],
    pink: [lightPalette.pink, darkPalette.pink],
    cyan: [lightPalette.blue, highlights.highlight2],
    violet: [lightPalette.violet, highlights.highlight3],
    gold: [lightPalette.gold, darkPalette.gold],
    label: '#191715',
    flag: '#ff0000',
    reference: ['#a61616', '#ff9393'],
    'print-line': '#aaa',
    'print-muted': '#333',

    // Messages
    'message-green': ['#117448', '#6edb9f'],
    'message-violet': ['#7344a4', guideAccent('violet')],

    // Infrastructure diagrams and service icons
    voice: [lightPalette.green, '#65d6ac'],
    pdf: ['#235ea1', '#82b8ff'],
    download: ['#484eaa', '#a1abff'],
    projects: ['#006c68', '#55d2cb'],
    memory: ['#106397', '#66c4ff'],
    playwright: ['#933c84', '#e69ad9'],
    latex: ['#794499', '#d0a5f5'],
    blender: [lightPalette.peach, '#ff996f'],
    service: [lightTheme.colors.background2, '#1b1b1e'],
    'flow-green': ['#386910', '#a1df68'],
    'flow-blue': ['#00669c', '#66c4ff'],
    'flow-teal': ['#006957', '#5cdac1'],
    'flow-canvas': [lightTheme.colors.background2, '#17181b'],
    'flow-surface': ['#f5f6f8', '#202125'],
    'flow-edge': ['#d4d7df', '#3c3e45'],
    backdrop: '#000a',
    'flow-muted': ['#555', '#bdbdbd'],

    // Network diagrams
    'vpn-ink': ['#142335', '#f7fafc'],
    'vpn-soft': ['#334653', '#d0dae3'],
    'vpn-muted': ['#475968', '#b8c6d1'],
    'vpn-frame': ['#d5dde3', '#35404a'],
    'vpn-surface': [lightTheme.colors.background2, '#191e23'],
    'vpn-field': ['#f7f9fc', '#10161c'],
    'vpn-quiet': ['#eaf0f4', '#252e36'],
    'vpn-wire': ['#91a5b4', '#596b79'],
    'vpn-tunnel': ['#e0d8f0', '#433957'],
    'vpn-green': ['#00613f', '#80efbc'],
    'vpn-gold': ['#934c00', '#ffcc71'],
    'vpn-red': ['#b32140', '#ff99a8'],
    'vpn-bar': ['#f6f8f9', '#151a1f'],
    'vpn-key': ['#684294', '#d9c5ff'],
    'vpn-unit': ['#eaf0f5', '#202932'],
    'vpn-outline': ['#8ca1af', '#526779'],
    'vpn-active': ['#399671', '#389f76'],
    'vpn-selected': ['#cceddd', '#143c2f'],

    // Service browser
    'desktop-edge': ['#dcdad9', '#454347'],
    'desktop-rule': ['#e6e4e2', '#474548'],
    'desktop-scroll': ['#918d90', '#928e93'],
    'desktop-hover': ['#c34c1b', '#ff9462'],
    'desktop-shadow': '#0002',
    'desktop-bar': '#0f0e11',
    'desktop-purple': '#361044',
    'desktop-burgundy': '#881453',
    'desktop-coral': '#fa6031',
    window: ['#fbfaf9', '#282729'],
    'window-ink': ['#211e22', '#f7f5f4'],
    'window-shadow': '#1c071b87',
    'window-sidebar': ['#ebe9e8', '#343335'],
    'window-hover': ['#dedcdb', '#49474a'],
    'window-selection': ['#f7d5c8', '#713721'],
    'window-accent': ['#872707', '#ffe5d8'],
    'window-border': ['#cfcaca', '#605d62'],
    'window-field': [lightTheme.colors.background2, '#1e1d20'],
    'window-placeholder': ['#706c70', '#bcb6bf'],
    'window-focus': ['#d74917', '#ff9a70'],
    'window-link': ['#96380d', '#ffac85'],
    'window-muted': ['#59545b', '#d4cfd4'],

    // Desktop wallpaper
    'desktop-plum': '#551353',
    'desktop-pink': '#e82876',
    'desktop-grape': '#3a1040',
    'desktop-red': '#ed343b',
    'desktop-orange': '#fc802d',
};
