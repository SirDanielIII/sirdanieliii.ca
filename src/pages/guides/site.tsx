import '@vitejs/plugin-react/preamble';
import {flushSync} from 'react-dom';
import {createRoot} from 'react-dom/client';
import {BrowserRouter} from 'react-router';
import App from '../../App';
import GuidesPage from './GuidesPage';
import {readGuide, rememberGuide} from './guideDocument';

// A direct link already has the article. Adopt it before first render without fetching again.
const guide = readGuide(document, location.pathname.replace(/index\.html$/, ''));
if (window.frameElement?.hasAttribute('data-guide-embed')) {
    document.documentElement.dataset.embedded = '';
} else if (guide) {
    rememberGuide(guide);
    if (!document.head.querySelector('link[rel~="icon"]')) {
        const icon = document.createElement('link');
        icon.rel = 'icon';
        icon.href = '/favicon.png';
        document.head.append(icon);
    }
    const root = document.createElement('div');
    root.id = 'root';
    document.body.replaceChildren(root);
    flushSync(() => {
        createRoot(root).render(<BrowserRouter><App guides={<GuidesPage/>}/></BrowserRouter>);
    });
}
