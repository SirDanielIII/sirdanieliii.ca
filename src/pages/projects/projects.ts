import type {ProjectColorScheme, ProjectData} from './types';

function validPalette(value: unknown): value is ProjectColorScheme {
    return typeof value === 'object' && value !== null
        && 'title' in value && typeof value.title === 'string'
        && 'description' in value && typeof value.description === 'string'
        && 'background' in value && typeof value.background === 'string';
}

function readProject(value: unknown): ProjectData {
    const project = value as Partial<ProjectData> | null;
    if (!project || typeof project.folder !== 'string' || typeof project.title !== 'string'
        || typeof project.description !== 'string' || !Array.isArray(project.tags)
        || !project.tags.every(tag => typeof tag === 'string')
        || !project.colors || !validPalette(project.colors.light) || !validPalette(project.colors.dark)
        || (project.thumbnail != null && typeof project.thumbnail !== 'string')) {
        throw new Error('The project server returned an unexpected response.');
    }
    // PHP serializes an empty associative array as [].
    return {...project, actions: Array.isArray(project.actions) ? {} : project.actions} as ProjectData;
}

export async function loadProjects(signal: AbortSignal): Promise<ProjectData[]> {
    const response = await fetch('/scripts/list_projects.php', {headers: {Accept: 'application/json'}, signal});
    const data: unknown = await response.json();
    if (!response.ok) {
        const message = typeof data === 'object' && data !== null && 'error' in data
            ? String(data.error)
            : `The project server returned status ${String(response.status)}.`;
        throw new Error(message);
    }
    if (!Array.isArray(data)) throw new Error('The project server returned an unexpected response.');
    return data.map(readProject);
}

export function projectAssetUrl(folder: string, asset: string) {
    if (/^(?:[a-z][a-z\d+.-]*:|\/)/i.test(asset)) return asset;
    const path = asset.split('/').map(encodeURIComponent).join('/');
    return `/projects/${encodeURIComponent(folder)}/${path}`;
}

export function projectWindowSearch(search: string, folder?: string) {
    const params = new URLSearchParams(search);
    if (folder) params.set('embed', folder);
    else params.delete('embed');
    return params.toString();
}

export function formatVersion(version: string | number) {
    const label = String(version);
    return /^v/i.test(label) ? label : `v${label}`;
}

export function formatDate(date?: string | number | null) {
    if (!date) return null;
    const label = String(date);
    const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(label);
    return iso ? `${iso[2]}/${iso[3]}/${iso[1]}` : label;
}
