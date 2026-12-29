# Publish content

Upload the changed files to the matching paths on the server and refresh. Keep the local copies current for your next deploy. Photo viewers open the full original, so check for sensitive details and location metadata before uploading.

## Add a project or game

1. Copy [Modern Pong’s project.json](../public/projects/Modern_Pong/project.json) into `public/projects/<name>/`. Update the details and icon. Put `download`, `github` and `visit` links under `actions`. Remove `window` for a regular project.
2. For a game, extract the web build into `embed/` and point `window.embed` at its HTML file. List keys under `window.controls`. Use `Space / W / ↑` for alternatives. For separate control lists by game mode, put each list under its heading in `window.controlGroups`, as in [Devil’s Reach](../public/projects/Devils_Reach/project.json).
3. Upload the entire project folder, including downloads. Test Play, then copy the address to share the game.

Remove `project.json` to unlist a project. Files left on the server are still public.

## Add a guide

1. Copy the [recipe template](guide-templates/recipe/index.html) for recipes or the [article template](guide-templates/article/index.html) for everything else. Save it as `public/guides/<category>/<slug>/index.html`. Use lowercase letters, digits and hyphens for folders.
2. Choose a guide colour from [the site theme](../src/css/theme.ts) (gold, blue, pink, teal, violet or peach). Set the author, time and colour in `<head>`. Write the article title in `<h1>`, the introduction in `<p class="details">` and the date in `<time datetime="2026-12-29">29 December 2026</time>`. Repeat the introduction paragraph as needed. Recipes can include a Chinese subtitle below the title. For drafts, remove `guide-time` and replace the byline contents with "Work in Progress". The catalogue will show that status.
3. Give each `<h2>` a stable ID like `step-2` or `models`. The sidebar, numbering and chapter links are automatic. Use `<main data-unnumbered>` to hide numbers.
4. Put originals in `photos/` and [generate previews and JSON](previews.md#guide-photos). Set alt text on each `<img>`. For a cover, uncomment the photo in `<header>` and use the preview image's width and height. The header crops it to 4:3 and the viewer shows the full image.
5. Upload the folder to `guides/<category>/<slug>/` on the server, with `index.html` last. New guides and edits need no build after the [one-time Apache setup](../README.md#guide-link-previews).

Search and link previews use the article title and opening paragraph. Previews show the cover photo or the site avatar if there’s no cover. The browser tab still reads “Sir Daniel III”.

Vite refreshes the standalone colour stylesheet from the global theme on startup and build. Edit the theme to add new colours. Existing colours work without a build.

The templates load [guide.css](../public/guides/_shared/guide.css) for the layout, headings and photos, followed by [recipe.css](../public/guides/_shared/recipe.css) for recipes or [article.css](../public/guides/_shared/article.css) for documentation and blogs. Keep both links in that order. For styles unique to a guide, link its own `index.css` last using an absolute path like `/guides/documentation/<slug>/index.css`.

[guide.js](../public/guides/_shared/guide.js) handles theme and links and loads the optional helpers automatically. Use plain list items in `.ingredients` for the recipe checklist. A link like `<a data-guide-table href="services/services.html">View services</a>` displays the first table from a companion page in the guide folder or a subfolder. Keep the link text useful for readers without JavaScript.

Guides sort alphabetically by title. The list crops covers to 3:2. Use `guide-cover-position` (e.g. `50% 25%`) to adjust the crop or `guide-thumbnail` to choose a separate image.

### Link to an SD_NAS diagram

Select a view and copy the URL from the address bar. For example, `#hardware?build=original&open=storage` opens the original build with Storage expanded, `#vpn?setup=tap&step=3` opens step 3 of the TAP walkthrough, and `#services?category=nas` shows the NAS services. Keep each service category’s `data-view` value stable when renaming or reordering categories.

Only interactive diagrams add parameters to the chapter URL. Static diagrams keep the chapter URL unchanged.

### Update the SD_NAS hardware

Copy the **HTML** export from Canadian PCPartPicker. In [sd-nas/pcpartpicker](../public/guides/documentation/sd-nas/pcpartpicker/), replace the entire contents of [pcpartpicker-current-build.html](../public/guides/documentation/sd-nas/pcpartpicker/pcpartpicker-current-build.html) or [pcpartpicker-original-build.html](../public/guides/documentation/sd-nas/pcpartpicker/pcpartpicker-original-build.html). Paste the whole export, including its link, table, total and footer. Save and refresh section 2. For future parts updates, upload only the file you changed.

Enter purchase prices in CAD before shipping and taxes. The guide checks the item prices against the exported total and ignores the automatic shipping and tax note. The original list was transcribed from the archived screenshot with the corrected onboard Ethernet specification.

[pcpartpicker-diagram.html](../public/guides/documentation/sd-nas/pcpartpicker/pcpartpicker-diagram.html) contains the build date, hand-me-down note and saved changelog link. It also serves as a standalone preview. Check all three views, especially any new custom parts. Unrecognized types appear under Other hardware.

### Update the SD_NAS storage pool

Section 4 reads drive models and capacities from the same current PCPartPicker export as section 2. PCPartPicker doesn't record how ZFS groups the disks. In [index.html](../public/guides/documentation/sd-nas/index.html), keep one entry in `.pool-members` for each mirrored pair. Copy the name from `zpool status` and set `data-product` to the case-sensitive ID after `/product/` in the drive's PCPartPicker link.

When a pair changes, update that entry and the export together. Each entry needs two drives of the matching model. The guide leaves unassigned disks out of the pool and hides the diagram and totals if it can't match a pair. The RAID comparison uses its own example drives, and the dated scrub report is a historical snapshot.

### Update the SD_NAS services

Edit [services/services.html](../public/guides/documentation/sd-nas/services/services.html) once for both the guide and the standalone page. Each `tbody` starts with a category heading and icon, followed by one row per service. Sort the categories alphabetically and the services alphabetically within each category. List the app credits in the same order in a single list. Keep desktop and sidebar icons in a separate alphabetical list. Local AI has its own link below the category buttons. Keep `id="service-map"` on the table for existing links.

Keep Ubuntu and category icons directly in [services/logos/](../public/guides/documentation/sd-nas/services/logos/). Store each app logo inside its category folder. Use lowercase names with hyphens, such as `logos/docker-apps/nextcloud-aio.svg`. The Windows 11 VM uses `logos/testing/vmware-workstation.png`.

Replace a file in place to update both views and the [credits page](../public/guides/documentation/sd-nas/services/sources.html). Update its “Original Link” if the source changes. For a new filename, update both HTML files and check the image styles in `services.css` and `sources.css`.

## Update the portfolio

- Edit the [overview](../public/portfolio/portfolio.json) for intro text and cover images.
- [Generate a preview](previews.md#portfolio-photos) to add a photograph. To unlist it, rename its local JSON to `name.json.disabled` and remove the old `name.json` from the server. The original remains publicly accessible.
- Copy an existing entry in [Videography](../public/portfolio/video/videography.json) or [Short Films](../public/portfolio/short_film/short-films.json). Give it a unique slug. Array order controls display order.
- Use a YouTube link or [add a Jellyfin stream](streaming.md). Set `featuredFilm` to a film’s slug or `null` to hide the feature.

Changes to [homepage cards](../src/pages/home/homeSections.ts) and [merch](../src/pages/merch/merch.ts) need a [rebuild](../README.md#deploy).
