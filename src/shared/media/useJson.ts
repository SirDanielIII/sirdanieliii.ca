import {useCallback} from 'react';
import {useRequest} from '../useRequest';

const pending = new Map<string, Promise<unknown>>();

function loadJson(url: string): Promise<unknown> {
    let request = pending.get(url);
    if (!request) {
        request = fetch(url, {cache: 'no-cache'})
            .then(async response => {
                if (!response.ok) throw new Error('Content could not be loaded.');
                return await response.json() as unknown;
            })
            .finally(() => { pending.delete(url); });
        pending.set(url, request);
    }
    return request;
}

/** Share in-flight requests only; revisiting a page revalidates its editable JSON. */
export function useJson<T>(url: string, validate?: (value: unknown) => value is T) {
    const load = useCallback(async () => {
        // A shared fetch can outlive one subscriber. useRequest ignores its result after unmount.
        const data = await loadJson(url);
        if (validate && !validate(data)) throw new Error('Invalid content.');
        return data as T;
    }, [url, validate]);

    return useRequest(load);
}
