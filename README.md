# sirdanieliii.ca

> 🍓 My personal website and resource hub, featuring [coding projects and playable games](https://sirdanieliii.ca/projects/), a [photography and film portfolio](https://sirdanieliii.ca/portfolio/), [guides and family recipes](https://sirdanieliii.ca/guides/), and [merch](https://sirdanieliii.ca/merch/).

## 🛠️ Tech Stack

| Layer | Tech |
| --- | --- |
| Frontend | React, TypeScript, React Router, Vite |
| Styling | styled-components, CSS |
| Backend | PHP 8.1+ with DOM |
| Video streaming | Jellyfin, HLS, hls.js |
| Hosting | Ubuntu and Apache on my homelab server, SD_NAS |

## 🚀 Run locally

Use Node.js 24 and PHP CLI 8.1+. On Ubuntu, run `sudo apt install php-xml` to enable DOM for the Guides page.

```sh
npm ci
npm run dev
```

`npm run dev` starts both Vite and PHP’s built-in server. Open [localhost:5173](http://localhost:5173) for the site. Vite forwards `/scripts/` requests to PHP at `localhost:8000`, which serves the project, guide and portfolio data from `public/`.

## Deploy

Restore any photos, previews, downloads and game builds missing from Git. Run `npm run build` and copy the contents of `dist/` to the Apache web root.

If you just installed `php-xml` and use Apache’s PHP module, run `sudo systemctl restart apache2`.

[Generate previews](docs/previews.md) · [Publish content](docs/publishing.md) · [Add a Jellyfin stream](docs/streaming.md)

### Guide link previews

Enable Apache’s `mod_rewrite` once. When deploying the site, include the hidden `guides/.htaccess` file and the entire `scripts/` folder. Deploy the frontend and PHP changes together.

If Apache ignores `.htaccess`, add this block to the virtual host using the actual path to `guides/`, then reload Apache.

```apache
<Directory "/path/to/web-root/guides">
    Options +FollowSymLinks
    AllowOverrideList RewriteEngine RewriteCond RewriteRule
</Directory>
```

Open a guide and check **View page source** for `og:title` and `og:image`. After that, just [upload each guide folder](docs/publishing.md#add-a-guide).
