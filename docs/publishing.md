# Publish content

Upload the changed files to the matching paths on the server and refresh. Keep the local copies current for your next deploy.

## Add a project or game

1. Copy [Modern Pong’s project.json](../public/projects/Modern_Pong/project.json) into `public/projects/<name>/`. Replace the details, icon and links. Remove `window` for a regular project.
2. For a game, extract the web build into `embed/` and point `window.embed` at its HTML file. List keys under `window.controls`. Use `Space / W / ↑` for alternatives.
3. Upload the entire project folder, including downloads. Test Play, then copy the address to share the game.

Remove `project.json` to unlist a project. Files left on the server are still public.

## Add a guide

1. Copy the [recipe](guide-templates/recipe/index.html), [blog](guide-templates/blog/index.html) or [documentation](guide-templates/documentation/index.html) template to `public/guides/<category>/<slug>/index.html`. Use lowercase letters, digits and hyphens for folder names.
2. Update the title, metadata and page text. Give each chapter’s `<h2>` a unique ID. The sidebar and address bar use it as you scroll or select a chapter. Use IDs like `step-2` for recipe instructions, `chapter-2` for a blog post or `models` for documentation. Keep these IDs stable so shared links keep working. Use `<main data-unnumbered>` to omit numbers from the headings and sidebar. Lower `guide-order` values appear first.
3. When you revise a guide, update the `<time>` in its byline. Set `datetime` to the revision date in YYYY-MM-DD format, put the full date in `title`, and show the month and year above the heading.
4. For photos, [generate previews](previews.md). Link to the original with `class="photo"` and display the WebP inside the link. The recipe template includes an example.

If the card is missing, check `/scripts/list_guides.php` and make sure PHP has DOM enabled.

## Update the portfolio

- Edit the [overview](../public/portfolio/portfolio.json) for intro text and cover images.
- [Generate a preview](previews.md) to add a photograph. Remove its JSON to unlist it.
- Copy an existing entry in [Videography](../public/portfolio/video/videography.json) or [Short Films](../public/portfolio/short_film/short-films.json). Give it a unique slug. Array order controls display order.
- Use a YouTube link or [add a Jellyfin stream](streaming.md). Set `featuredFilm` to a film’s slug or `null` to hide the feature.

Changes to [homepage cards](../src/pages/home/homeSections.ts) and [merch](../src/pages/merch/merch.ts) need a [rebuild](../README.md#deploy).
