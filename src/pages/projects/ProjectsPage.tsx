import {useMemo, useState} from 'react';
import {useSearchParams} from 'react-router';
import {useRequest} from '../../shared/useRequest';
import ProjectCard from './ProjectCard';
import ProjectSkeleton from './ProjectSkeleton';
import {loadProjects} from './projects';

import {
    PageContainer,
    FormControl,
    VisuallyHidden,
    SearchInput,
    InputBorder,
    Grid,
    MessagePanel,
    MessageTitle,
    MessageCopy,
    RetryButton,
    LoadingState,
    LoadingMessage,
    LoadingTitle,
    LoadingCopy,
    LoadingDots,
    SkeletonGrid,
} from '../../css/projects/ProjectsPage.styles';

function searchText(value: string) {
    return value.toLocaleLowerCase().replace(/['\u2019]/g, '');
}

function ProjectsPage() {
    const {data: projects, status, error, retry} = useRequest(loadProjects);
    const [params] = useSearchParams();
    const selectedFolder = params.get('embed');
    const [query, setQuery] = useState('');
    const normalizedQuery = searchText(query.trim());
    const filteredProjects = useMemo(() => {
        if (!projects) return [];
        if (!normalizedQuery) return projects;
        const matches = (value: string) => searchText(value).includes(normalizedQuery);
        return projects.filter(project =>
            // Forward can reopen a project after the search has changed.
            (project.window !== undefined && project.folder === selectedFolder)
            || matches(project.title) || matches(project.description) || project.tags.some(matches),
        );
    }, [projects, normalizedQuery, selectedFolder]);

    return (
        <PageContainer>
            <FormControl>
                <VisuallyHidden>Search projects</VisuallyHidden>
                <SearchInput
                    type="search"
                    placeholder="Search projects..."
                    value={query}
                    onChange={event => {
                        setQuery(event.target.value);
                    }}
                />
                <InputBorder/>
            </FormControl>

            {status === 'loading' && (
                <LoadingState role="status" aria-live="polite" aria-label="Loading projects">
                    <LoadingMessage>
                        <LoadingTitle>
                            ROUNDING UP THE PROJECTS
                            <LoadingDots aria-hidden="true"><span/><span/><span/></LoadingDots>
                        </LoadingTitle>
                        <LoadingCopy>This can take a moment while the project files wake up.</LoadingCopy>
                    </LoadingMessage>
                    <SkeletonGrid aria-hidden="true">
                        <ProjectSkeleton/>
                        <ProjectSkeleton/>
                        <ProjectSkeleton/>
                        <ProjectSkeleton/>
                    </SkeletonGrid>
                </LoadingState>
            )}

            {status === 'error' && (
                <MessagePanel role="alert">
                    <MessageTitle>THE PROJECTS GOT LOST.</MessageTitle>
                    <MessageCopy>{error}</MessageCopy>
                    <RetryButton type="button" onClick={retry}>
                        TRY AGAIN
                    </RetryButton>
                </MessagePanel>
            )}

            {status === 'ready' && filteredProjects.length === 0 && (
                <MessagePanel>
                    <MessageTitle>NO PROJECTS FOUND.</MessageTitle>
                    <MessageCopy>Try a different title, description, or tag.</MessageCopy>
                </MessagePanel>
            )}

            {status === 'ready' && filteredProjects.length > 0 && (
                <Grid>
                    {filteredProjects.map(project => (
                        <ProjectCard key={project.folder} project={project} selected={project.folder === selectedFolder}/>
                    ))}
                </Grid>
            )}
        </PageContainer>
    );
}

export default ProjectsPage;
