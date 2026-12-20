import {useRef} from 'react';
import downloadIcon from '../../assets/icons/download-black.svg';
import githubIcon from '../../assets/icons/github-black.svg';
import linkIcon from '../../assets/icons/link-black.svg';
import type {CardPalette} from '../../css/projects/ProjectCard.styles';
import {ProjectDialog} from '../../css/projects/ProjectWindow.styles';
import {useModalDialog} from '../../shared/media/useModalDialog';
import type {ProjectData} from './types';

interface ProjectWindowProps {
    project: ProjectData;
    palette: CardPalette;
    thumbnail?: string;
    download?: string;
    embed?: string;
    version?: string | number | null;
    updatedDate: string | null;
    opener: HTMLElement;
    onClose: () => void;
}

export default function ProjectWindow({
    project, palette, thumbnail, download, embed, version, updatedDate, opener, onClose,
}: ProjectWindowProps) {
    const dialog = useModalDialog(opener, onClose);
    const player = useRef<HTMLIFrameElement>(null);
    const {visit, github} = project.actions ?? {};
    const enterFullscreen = () => {
        const frame = player.current;
        if (!frame) return;
        frame.focus();
        void frame.requestFullscreen().catch(() => {
            // An embedding policy can still deny fullscreen. Keep the inline game active.
            frame.focus();
        });
    };

    return (
        <ProjectDialog
            {...dialog}
            onClick={embed ? undefined : dialog.onClick}
            onCancel={event => {
                if (document.fullscreenElement) {
                    event.preventDefault();
                    void document.exitFullscreen();
                }
            }}
            $palette={palette}
            data-player={Boolean(embed)}
            aria-labelledby="project-window-title"
        >
            {embed && (
                <div className="player">
                    <iframe ref={player} src={embed} title={project.title} allow="autoplay; fullscreen"/>
                    <div className="player-controls">
                        <a href={embed} target="_blank" rel="noopener noreferrer">
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M13 4h7v7M20 4 10 14M9 5H4v15h15v-5"/>
                            </svg>
                            Open in new window
                        </a>
                        {document.fullscreenEnabled && (
                            <button type="button" onClick={enterFullscreen}>
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                    <path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>
                                </svg>
                                Fullscreen
                            </button>
                        )}
                    </div>
                </div>
            )}
            <aside>
                <div className="project-meta">
                    {thumbnail && <img src={thumbnail} alt=""/>}
                    <div>
                        {version && <strong>{version}</strong>}
                        {updatedDate && <time dateTime={String(project.lastUpdated)}>Updated {updatedDate}</time>}
                    </div>
                    <button type="button" data-viewer-close aria-label="Close" onClick={() => { dialog.ref.current?.close(); }}>
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19"/></svg>
                    </button>
                </div>
                <h2 id="project-window-title">{project.title}</h2>
                <p>{project.description}</p>
                {project.window?.note && <p className="project-note">{project.window.note}</p>}
                <div className="project-links">
                    {download && <a href={download} download><img src={downloadIcon} alt=""/>Download</a>}
                    {github && <a href={github} target="_blank" rel="noopener noreferrer"><img src={githubIcon} alt=""/>GitHub</a>}
                    {visit && <a href={visit} target="_blank" rel="noopener noreferrer"><img src={linkIcon} alt=""/>Visit project</a>}
                </div>
            </aside>
        </ProjectDialog>
    );
}
