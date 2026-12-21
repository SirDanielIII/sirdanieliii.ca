import {defineConfig, type Connect} from 'vite'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import react from '@vitejs/plugin-react'

// Match Apache's directory URLs, including links saved before guides were static sites.
function guideDirectories(root: string): Connect.NextHandleFunction {
    return (req, res, next) => {
        const url = req.url ?? ''
        const path = url.split('?')[0]
        if (!/^\/guides\/(?:[a-z0-9-]+\/)+[a-z0-9-]+\/?$/.test(path) || !existsSync(join(root, path, 'index.html'))) {
            next()
            return
        }
        const query = url.slice(path.length)
        if (!path.endsWith('/')) {
            res.writeHead(302, {Location: path + '/' + query}).end()
            return
        }
        req.url = path + 'index.html' + query
        next()
    }
}

// https://vite.dev/config/
export default defineConfig({
    plugins: [
        react(),
        {
            name: 'guide-directories',
            configureServer(server) {
                server.middlewares.use((req, _res, next) => {
                    // Let Vite transform the development entry and attach its hot-update client.
                    if (req.url?.split('?')[0] === '/guides/_shared/site.js') {
                        req.url = req.url.replace('/guides/_shared/site.js', '/src/pages/guides/site.dev.ts')
                    }
                    next()
                })
                server.middlewares.use(guideDirectories(server.config.publicDir))
            },
            configurePreviewServer(server) {
                server.middlewares.use(guideDirectories(server.config.build.outDir))
            },
            // Apache serves these physical directories before applying the SPA fallback.
            generateBundle: {
                order: 'post',
                handler(_, bundle) {
                    const index = bundle['index.html']
                    if (index.type === 'asset') {
                        this.emitFile({type: 'asset', fileName: 'guides/index.html', source: index.source})
                        this.emitFile({type: 'asset', fileName: 'projects/index.html', source: index.source})
                    }
                },
            },
        },
    ],
    // Static HTML can load the shared site navigation without knowing bundled asset hashes.
    build: {
        rolldownOptions: {
            input: {index: 'index.html', guideSite: 'src/pages/guides/site.tsx'},
            output: {
                entryFileNames: chunk => chunk.name === 'guideSite' ? 'guides/_shared/site.js' : 'assets/[name]-[hash].js',
            },
        },
    },
    assetsInclude: ['**/*.JPG'],
    server: {
        proxy: {
            '/media': {
                target: 'https://sirdanieliii.ca',
                changeOrigin: true,
            },
            '/scripts': {
                target: 'http://localhost:8000',
                changeOrigin: true,
            },
        },
    },
})
