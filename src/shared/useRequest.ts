import {useEffect, useState} from 'react';

type RequestState<T> =
    | {status: 'loading'; data: null; error: null}
    | {status: 'ready'; data: T; error: null}
    | {status: 'error'; data: null; error: string};

const loading = {status: 'loading', data: null, error: null} as const;

/** The loader must have a stable identity. Its owner decides how to cache and validate responses. */
export function useRequest<T>(load: (signal: AbortSignal) => Promise<T>) {
    const [state, setState] = useState<RequestState<T>>(loading);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        const {signal} = controller;
        // Skip effects that are cleaned up immediately, including Strict Mode's initial remount.
        queueMicrotask(() => {
            if (signal.aborted) return;
            void load(signal).then(
                data => {
                    if (!signal.aborted) setState({status: 'ready', data, error: null});
                },
                (reason: unknown) => {
                    const error = reason instanceof Error ? reason.message : 'An unknown error occurred.';
                    if (!signal.aborted) setState({status: 'error', data: null, error});
                },
            );
        });
        return () => { controller.abort(); };
    }, [load, attempt]);

    function retry() {
        setState(loading);
        setAttempt(value => value + 1);
    }

    return {...state, retry};
}
