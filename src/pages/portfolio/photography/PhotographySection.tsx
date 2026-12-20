import {useMemo} from 'react';
import {Link} from 'react-router';
import {CollectionIntro, Eyebrow, GalleryMessage} from '../../../css/portfolio/shared/PortfolioTypography.styles';
import {Filters} from '../../../css/portfolio/photography/Photography.styles';
import {usePhotography} from './photography';
import PhotographyGallery from './PhotographyGallery';
import PhotoViewer from './PhotoViewer';
import {resolvePhotoSelection, usePhotoSelection} from './usePhotoSelection';

export default function PhotographySection() {
    const {data, status, retry} = usePhotography();
    const {opener, searchParams, requestedPhoto, openPhoto, closePhoto} = usePhotoSelection();
    const requestedCategory = searchParams.get('category') ?? '';
    const category = data?.categories.find(item => item.id === requestedCategory);
    const activeCategory = category?.id ?? '';
    const filtered = useMemo(() => activeCategory
        ? data?.photos.filter(photo => photo.category === activeCategory) ?? []
        : data?.photos ?? [], [data, activeCategory]);
    const selection = data && resolvePhotoSelection(requestedPhoto, filtered, data.photos);
    const categoryUrl = (id: string) => {
        const next = new URLSearchParams(searchParams);
        next.delete('photo');
        if (id) next.set('category', id);
        else next.delete('category');
        return {search: next.size ? `?${next.toString()}` : ''};
    };

    return <>
        <CollectionIntro>
            <Eyebrow>01 / Photography</Eyebrow>
            <h1>Point <em>& click.</em> 📸</h1>
            <p>I initially got into photography during Grade 8 with my Dad's Nikon D70s. Since then, I’ve photographed friends, events, landscapes, client work, and plenty of random things I thought looked cool. Not much has changed, really. I just have better gear now.</p>
            <p>(I love FujiFilm 💖).</p>
        </CollectionIntro>
        <Filters aria-label="Photography categories">
            <Link to={categoryUrl('')} aria-current={!activeCategory ? 'page' : undefined} aria-controls="photo-gallery">All work</Link>
            {data?.categories.map(item => <Link key={item.id} to={categoryUrl(item.id)} aria-current={activeCategory === item.id ? 'page' : undefined} aria-controls="photo-gallery">
                {item.title}{item.status === 'coming-soon' && <small>· Coming Soon</small>}
            </Link>)}
            <span role="status">{status === 'loading' ? 'Loading photography…' : status === 'error' ? 'Photography unavailable' : category?.status === 'coming-soon' ? 'Coming Soon' : `${String(filtered.length)} photographs`}</span>
        </Filters>
        {status === 'ready' && requestedCategory && !category && <GalleryMessage><p>This category was not found. Showing all work.</p></GalleryMessage>}
        {status === 'ready' && requestedPhoto && !selection && <GalleryMessage role="status"><p>This photograph is no longer available.</p><button type="button" onClick={closePhoto}>Return to gallery</button></GalleryMessage>}
        <PhotographyGallery key={activeCategory} items={filtered} category={category} status={status} retry={retry} onOpen={openPhoto} />
        {selection && <PhotoViewer items={selection.items} index={selection.index} opener={opener} onNavigate={openPhoto} onClose={closePhoto} />}
    </>;
}
