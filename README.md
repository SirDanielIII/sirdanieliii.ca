# sirdanieliii.ca

> 🍓 My personal website & resource hub— featuring a dynamic projects page, guides, portfolio, and merch. 😏

---

## 🛠️ Tech Stack

| Layer    | Tech                                                    |
|----------|---------------------------------------------------------|
| Frontend | React + Typescript + Vite                               |
| Styling  | styled‑components 6, vanilla CSS                        |
| Backend  | PHP 8.1+ with DOM (CLI for dev, Apache2 + PHP module in production) |

---

## 🚀 Getting Started

### 1. Clone & install packages

```bash
git clone https://github.com/SirDanielIII/sirdanieliii.ca.git
cd sirdanieliii.ca
npm install
```

### 2. Commands to run during development

| Script              | What it does                                                                                                                  |
|---------------------|-------------------------------------------------------------------------------------------------------------------------------|
| `npm run serve:php` | Starts PHP built‑in server on **http://localhost:8000** serving `public/`                                                     |
| `npm run dev`       | Runs **both** `serve:php` and Vite dev‑server (via `concurrently`) on **http://localhost:5173** & proxies `/scripts/*` to PHP |
| `npm run build`     | Type‑checks (`tsc -b`) then builds optimized production bundle into `dist/`                                                   |

### 3. Verification

Use Node.js 24 for the TypeScript tests, PHP CLI with DOM, and Python with Pillow installed from `tools/photography/requirements.txt`. Run these from the repository root.

```sh
npm test
npm run lint
npm run typecheck
npm run build
```

`npm test` runs the Node, PHP and Python suites. The HTTP tests start their own temporary PHP server. Run a single group with `npm run test:node`, `npm run test:php` or `npm run test:python`.

Browser checks need the local artwork and project builds, a running `npm run dev` and a disposable tab in Chrome DevTools CLI. Pass the CLI's JavaScript entry point and the tab's numeric ID. Both scripts change the tab's viewport and navigation history. To use a different local server, append its origin as the last argument.

```sh
node tools/test_site.mjs /path/to/chrome-devtools.js PAGE_ID
node tools/portfolio/test_viewers.mjs /path/to/chrome-devtools.js PAGE_ID
```

### 4. How to Deploy (Apache2)

1. Run `npm run build`.
2. Copy everything in `dist/` into DocumentRoot, including the portfolio JSON, assets and PHP endpoints.

Portfolio content is editable public JSON loaded at runtime. Update the JSON/assets on the server and refresh; no website rebuild or content cache generation is needed. Overview copy/artwork lives in `public/portfolio/portfolio.json`; video and film entries live beside their assets in `public/portfolio/video/videography.json` and `public/portfolio/short_film/short-films.json`. Photography uses one JSON sidecar per original; deleting that JSON unpublishes the photo.

Generate photo metadata directly with `python tools/photography/generate.py PATH_TO_PHOTO`; add `--previews` to create WebP previews, or use `--all` for every configured original. Optional video/film artwork previews use `python tools/portfolio_media/previews.py`. Install Pillow once with `python -m pip install -r tools/photography/requirements.txt`. Builds do not run these tools. The home page uses `public/SD_NAS.JPG`, its preview and generated `SD_NAS.json` with the shared photography viewer. See [Editing the portfolio](docs/portfolio.md) and [Editing Videography and Short Films](docs/portfolio-media.md) for schemas and deployment details.

---

## Publishing projects

Add a `project.json` to each folder under `public/projects/` that should appear in the catalog. Removing the file unlists the project. The `actions.download`, `actions.github` and `actions.visit` fields each add a button to the card footer. The rest of the card is selectable.

To add a project window, include a `window` field like the one in [Snooze_Lose_Repeat](public/projects/Snooze_Lose_Repeat/project.json). Use an empty object for a details button, or put a trusted web build in the project's `embed/` folder and point to its HTML file. This adds a play button that loads the game alongside the project details. The optional `launchLabel` names the action for screen readers.

```json
{
  "window": {
    "embed": "embed/index.html",
    "launchLabel": "Play in browser",
    "paragraphs": [
      "I built this game in Processing for Grade 10 computer science.",
      "The assignment even allowed one secret, teacher-approved cheat."
    ],
    "controls": {
      "Move up": "W",
      "Move down": "S",
      "Pause": "Space"
    },
    "note": "Click the game to enable keyboard input."
  }
}
```

The card uses the top-level `description`. The window displays that description, then each string in the optional `window.paragraphs` array as a separate paragraph. Each action in `window.controls` gets its own row with the key or input on the right. Use `window.note` for tips below the controls. Both fields are optional.

Separate alternative inputs with ` or ` or ` / ` (including the spaces). For example, `"Turn up": "W or ↑"` shows two keycaps with “or” between them. `"Jump": "Space / W / ↑"` shows three. Multi-word names like `Mouse Click` stay on one keycap.

Share the play link or copy the address while the window is open, for example `/projects/?embed=Modern_Pong`. The value is the exact project folder name. Renaming a folder changes its link. “Open in new window” opens just the game.

Keep the card icon beside `project.json` as `icon.png` or `icon.webp` and set `thumbnail` to that filename. To change the card artwork, replace the icon and update `thumbnailAlt`. The game keeps its own copy of the artwork in `embed/`.

Git tracks only each project's `project.json` and card icon. Include downloads and complete web builds when deploying. Keep the build's files together with their original names. For Snooze_Lose_Repeat, extract `snooze-lose-repeat-web.zip` into `public/projects/Snooze_Lose_Repeat/embed/` and keep the EXE beside `project.json`. Serve `.wasm` as `application/wasm` and `.data` as `application/octet-stream`.

## Project structure

Guides are standalone sites under `public/guides/<category>/`. PHP discovers nested page folders and reads their `index.html` metadata on each library request. See [Publishing guides](docs/guides.md) for templates, discovery and deployment.

- `src/pages/<category>/`: each page's components, editable data, and helpers. Home card configuration is in `home/homeSections.ts`; merch configuration is in `merch/merch.ts`.
- `src/css/`: all styled-components definitions (`*.styles.ts`), global styles, fonts, and theme settings. Category folders mirror the page folders; shared styles live in `layout/` and `feedback/`.
- `src/shared/`: shared layout, feedback, navigation and media components. `useRequest.ts` handles loading, retries and unmounts. The portfolio and home page share in-flight JSON requests, while project and guide lists cancel their own requests on unmount.
- `src/utils/`: utilities used across categories.
- `src/assets/`: bundled images and icons; `public/`: public files and PHP endpoints.
- `public/portfolio/`: photography originals, previews, and editable photo metadata, included in the build.
- `tools/portfolio/`: overview JSON validation checks. `tools/photography/`: Python authoring generator and regression checks. `tools/portfolio_media/`: video/film preview generation and regression checks. `docs/`: editing guides.

Keep category-specific code with its page and styling in the matching CSS folder. Use lowercase folder names and direct imports. Larger category pages load on demand. No new styling library is required; configurable colours and image positions remain data-driven.
