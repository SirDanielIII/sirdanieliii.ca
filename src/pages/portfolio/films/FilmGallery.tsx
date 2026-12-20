import {FilmGalleryFrame} from '../../../css/portfolio/films/Films.styles';
import {filmImages, type Film, type GalleryImage} from '../media/media';
import type {OpenGallery} from '../media/useMediaViewer';

export default function FilmGallery({film, onOpen}: {film: Film; onOpen: OpenGallery}) {
    if (!film.posters.length && !film.screenshots.length) return null;
    const imageButton = (image: GalleryImage) => (
        <button key={image.src} type="button" aria-label={`Enlarge ${image.title}`}
            onClick={event => {
                // Preserve the first match when the same artwork is also the thumbnail.
                const index = filmImages(film).findIndex(item => item.src === image.src);
                onOpen(film, index, event.currentTarget);
            }}>
            <img src={image.previewSrc ?? image.src} alt={image.alt} width={image.width} height={image.height} loading="lazy" decoding="async" />
        </button>
    );
    return <FilmGalleryFrame aria-label={`${film.title} artwork`}>
        {film.posters.length > 0 && <div className="poster-set"><h4 className="gallery-label">Posters</h4><div className="poster-images">
            {film.posters.map(imageButton)}
        </div></div>}
        {film.screenshots.length > 0 && <div className="still-set"><h4 className="gallery-label">Stills · {film.screenshots.length}</h4>
            <div className="still-images" role="region" aria-label={`${film.title} stills`} tabIndex={0}>
                {film.screenshots.map(imageButton)}
        </div></div>}
    </FilmGalleryFrame>;
}
