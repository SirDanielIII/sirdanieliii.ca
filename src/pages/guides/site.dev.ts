// A broken import during an edit can prevent the whole React tree from starting.
// Keep this entry connected to Vite so an already-open guide recovers on the next edit.
try {
    await import('./site');
} catch (error) {
    import.meta.hot?.on('vite:beforeUpdate', () => {
        location.reload();
    });
    throw error;
}
