# Publish content

Upload the changed files to the matching paths on the server and refresh. Keep the local copies current for your next deploy. Photo viewers open the full original, so check for sensitive details and location metadata before uploading.

## Add a project or game

1. Copy [Modern Pong’s project.json](../public/projects/Modern_Pong/project.json) into `public/projects/<name>/`. Replace the details, icon and links. Remove `window` for a regular project.
2. For a game, extract the web build into `embed/` and point `window.embed` at its HTML file. List keys under `window.controls`. Use `Space / W / ↑` for alternatives.
3. Upload the entire project folder, including downloads. Test Play, then copy the address to share the game.

Remove `project.json` to unlist a project. Files left on the server are still public.

## Add a guide

1. Copy the [recipe template](guide-templates/recipe/index.html) for recipes or the [article template](guide-templates/article/index.html) for everything else. Save it as `public/guides/<category>/<slug>/index.html`. Use lowercase letters, digits and hyphens for folders.
2. Replace the metadata and text. Match `<title>` to `<h1>`. In `<time>`, update `datetime`, the tooltip and the visible month and year.
3. Give each `<h2>` a stable ID like `step-2` or `models`. The sidebar, numbering and chapter links are automatic. Use `<main data-unnumbered>` to hide numbers.
4. Put originals in `photos/`, [generate previews and JSON](previews.md#guide-photos) and edit the alt text. For a cover, uncomment the photo in `<header>` and update the paths, dimensions and alt text. The guide list uses the same photo.

The list crops covers to 3:2. Use `guide-cover-position` (e.g. `50% 25%`) to adjust the crop or `guide-thumbnail` to choose a separate image. Lower `guide-order` values appear first.

## Update the portfolio

- Edit the [overview](../public/portfolio/portfolio.json) for intro text and cover images.
- [Generate a preview](previews.md#portfolio-photos) to add a photograph. To unlist it, rename its local JSON to `name.json.disabled` and remove the old `name.json` from the server. The original remains publicly accessible.
- Copy an existing entry in [Videography](../public/portfolio/video/videography.json) or [Short Films](../public/portfolio/short_film/short-films.json). Give it a unique slug. Array order controls display order.
- Use a YouTube link or [add a Jellyfin stream](streaming.md). Set `featuredFilm` to a film’s slug or `null` to hide the feature.

Changes to [homepage cards](../src/pages/home/homeSections.ts) and [merch](../src/pages/merch/merch.ts) need a [rebuild](../README.md#deploy).
