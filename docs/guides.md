# Publishing guides

Each card on [the local Guides page](http://localhost:5173/guides/) opens a standalone HTML site. The library reads the folder names and each site's HTML metadata when it loads. Adding a page or category takes no React edits or rebuild on a deployed server.

## Add a site

1. Copy the [documentation](guide-templates/documentation/index.html), [recipe](guide-templates/recipe/index.html) or [blog](guide-templates/blog/index.html) folder into `public/guides/<category>/<slug>/`. You can also start with your own HTML site.
2. Add as many subfolders as you need between the category and the page. Use lowercase letters, digits and single hyphens in each name. Put `index.html` directly inside the page folder and keep its assets alongside it.
3. Edit the HTML head for the card, then write the page itself. Run `npm run dev` and refresh `/guides/`. Search for the title and open the card.

For example, this creates **Local AI → Ollama → Installation** in the sidebar. Give the page the title `Installation` in its HTML head.

```text
public/guides/
  local-ai/
    ollama/
      installation/
        index.html
        styles.css
        images/
          desktop.webp
        troubleshooting.html
```

Visit `/guides/local-ai/ollama/installation/` to read the page. The sidebar and the breadcrumbs on documentation and blog pages link to filters for the entire category and individual branches such as `/guides/?category=local-ai/ollama`. Each filter includes descendants.

Folders below the category with an `index.html` get a card and can have child pages too. Folders without one group their descendants. Use relative URLs like `./images/desktop.webp` for assets. Named files like `troubleshooting.html` are not listed separately. Prefix an entire branch with an underscore to exclude it from discovery. Excluded files are still publicly accessible, so keep private drafts outside `public/`.

## Card metadata

```html
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Running my first local model</title>
    <meta name="description" content="How I chose a model that fits on my GPU.">
    <meta name="keywords" content="Models, VRAM, Inference">
    <meta name="author" content="Daniel">
    <meta name="guide-time" content="5 min read">
    <meta name="guide-cover" content="images/desktop.webp">
    <meta name="guide-order" content="10">
    <meta name="guide-colour" content="#86baff">
</head>
```

Keep metadata in the HTML head. All fields are optional. The slug supplies a fallback title. Search includes the title, description, category, author and every comma-separated keyword. Recipe cards show all keywords in the order listed. Other guide cards show the first three.

- `guide-time` is the card footer text. When omitted, the author appears there.
- `guide-cover` is a local JPG, PNG, WebP or AVIF path relative to the entry page. Use simple filenames without spaces. The first result gets a wide card if it has a cover.
- `guide-order` defaults to 100 when missing, invalid or outside the finite numeric range. Lower numbers appear first. Entries with the same order sort by title in case-insensitive natural order.
- `guide-colour` takes a six-digit hex colour. The card, sidebar marker and article share this accent. Choose a bright shade for dark mode. Light mode darkens it automatically. Missing or invalid values fall back to gold (`#e9c683`).

## Layout and navigation

Keep the template's `#site-header`, `#guide-nav` and `.guide-layout` elements. The shared [site entry](../src/pages/guides/site.tsx) adds the website header, theme switch and guide tree. Your page owns everything inside `<main>`. You can add your own HTML, CSS and scripts there.

Keep the site header outside `.guide-layout`. The footer’s version and copyright stay fixed at the top of the sidebar while the guide list scrolls beneath them. Scope custom styles to `main` or a class inside it so that rules for article headings, navigation and links stay local to the document.

Switching guides keeps the header and sidebar mounted. The reader loads the next page’s `<main>`, title, metadata and styles. Use ordinary links such as `<a href="/guides/local-ai/ollama/installation/">Installation</a>` to navigate between documents. Direct links and refreshes still use the original HTML. The reader keeps up to eight recent documents in memory, including checked ingredients. Refresh to see edits to a cached document.

A standalone site with its own scripts, a custom `<base>` or no template layout opens in a frame inside the reading area so its scripts have their own document. Use the shared template without extra scripts for automatic chapter navigation.

For recipes, use the English dish name in both `<title>` and `<h1>`. Use 爸爸 and 妈妈 in titles, author credits and the recipe itself. Put the Chinese dish name in `.subtitle` and write your short introduction in `.details`. The card uses the separate `description` metadata. Add the Chinese name to `keywords` to display it on the card and include it in search.

Use internal chapter IDs such as `<h2 id="step-1">Preparation</h2>` and `<h2 id="step-2">Cooking</h2>`. The page and sidebar number the visible titles automatically in document order. In recipes, only headings inside `.recipe article` become chapters. Keep the ingredients and Health Canada references outside the article.

Leave numbers out of the heading text. Use `<ul>` for bullet points within each recipe step.

Click a document’s arrow to browse its chapters, its title to open the page, or a chapter to open that section directly. On small screens, open **Browse guides** to see the tree. Links scroll smoothly unless the reader prefers reduced motion.

To jump to a chapter within a page, use `<button type="button" data-guide-section="step-2">Cooking</button>`. To open a chapter in another guide, add `data-guide-section="step-2"` to a link to that guide. The address bar keeps the article URL. Refreshing the tab restores the reading position, including positions between headings.

Only the arrows expand or collapse the tree. Opening a title leaves your choices intact. The current article keeps its colour highlight as you read. The guide tree remembers which branches you opened within the browser tab, with separate scroll positions for the desktop sidebar and the mobile menu.

Keep `layout.css`, `guide.css` and the early `guide.js` script in the head as shown in the templates. They reserve the reading area and set the theme before the site navigation loads. Include the original width and height on images to keep chapter positions stable. In a `.recipe`, put `.ingredients` before the article so the instructions can wrap around it on wide screens.

The templates load [guide.css](../public/guides/_shared/guide.css) and [guide.js](../public/guides/_shared/guide.js) for layout, colour, printing and ingredient checkboxes. For recipes, tailor the Health Canada references at the bottom to the ingredients.

## Photos

Git tracks only JSON files inside each guide’s `photos/` folder. Back up the originals and deploy them with their WebP previews alongside the JSON files.

Guides use the [Portfolio photography tools and filename rules](portfolio.md#photography-workflow) and the shared photo viewer. Put the original in a `photos/` folder beside the guide's `index.html`. Avoid parentheses in photo filenames so PHP can match each link to its metadata. Anyone can download the original, so check its embedded metadata before publishing. Generate its JSON and WebP preview from the project root, using [sweet and sour pork](../public/guides/recipes/moms-sweet-and-sour-pork/index.html) as an example.

```sh
python tools/photography/generate.py --previews public/guides/recipes/moms-sweet-and-sour-pork/photos/finished-ribs.jpg
```

In the generated JSON, write the photo `title` in title case (for example, “Ginger and Green Onions”). Use sentence case for `description` and `alt`. Link the original and display the preview in the article. Copy the original dimensions and alt text into the HTML.

```html
<a class="photo" href="photos/finished-ribs.jpg">
    <img src="photos/previews/preview-finished-ribs.webp" width="6240" height="4160"
         alt="A bowl piled high with glossy sweet and sour pork spare ribs" loading="lazy">
</a>
```

The viewer follows the order of `a.photo` links in the guide. Set `guide-cover` to a linked original such as `photos/finished-ribs.jpg` to use its preview on the library card. Omit `loading="lazy"` for the first visible photo. Without JavaScript the links still open the originals.

## Deploy and update

- The initial deployment uses `npm run build` and the full `dist/` folder. The build creates `dist/guides/index.html` for the React library and `dist/guides/_shared/site.js` for the shared navigation. Keep both files when adding guides.
- Serve the full site from the domain root with PHP 8.1 or later and the DOM extension (often packaged as `php-xml`). Apache should serve existing files and directories, including directory indexes, before applying the SPA fallback. The static guides themselves work independently of PHP.
- After deployment, upload the new folder under the corresponding path in `guides/` on the server and reload the library. Keep the source copy under `public/guides/` too, so the next full deployment includes it. Only publish trusted HTML and scripts.
- To troubleshoot a missing card, check [list_guides.php](../public/scripts/list_guides.php) at `/scripts/list_guides.php`. Run `php public/scripts/list_guides.php` to inspect the JSON locally. Vite proxies this request to the PHP server on port 8000. For `npm run preview`, run `npm run serve:php` separately.
