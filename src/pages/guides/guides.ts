import {useRequest} from '../../shared/useRequest';
import type {Guide} from './guideCatalog';

async function loadGuides(signal: AbortSignal): Promise<Guide[]> {
    const response = await fetch('/scripts/list_guides.php', {signal});
    if (!response.ok) throw new Error('Could not load guides.');
    const data: unknown = await response.json();
    if (!Array.isArray(data)) throw new Error('Unexpected guides response.');
    return data as Guide[];
}

const emptyGuides: Guide[] = [];

export function useGuides() {
    const {data, status, retry} = useRequest(loadGuides);
    return {guides: data ?? emptyGuides, status, retry};
}
