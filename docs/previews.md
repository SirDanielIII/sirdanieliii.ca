# Generate photo previews

Run these commands from the repo root. Install Pillow once in your Python environment.

```sh
python -m pip install -r tools/photography/requirements.txt
```

## One photo

Put your original directly in a [configured category](../public/scripts/photography/config.json) or a guide’s `photos/` folder. Use a unique filename without parentheses. Replace this example path with yours.

```sh
python tools/photography/generate.py --previews public/portfolio/photography/landscapes/cn_tower.jpg
```

Edit `title`, `description`, `alt` and `weighting` in the new JSON. Higher weights appear first. Upload the original, the JSON and `previews/preview-cn_tower.webp` together. Rerunning the command keeps your edits.

## Homepage photo

```sh
python tools/photography/generate.py public/SD_NAS.JPG --previews --preview public/preview-SD_NAS.webp
```

## Batch updates

- **Portfolio photos** — `python tools/photography/generate.py --all --previews` processes every configured category. **This recreates missing JSON and can relist photos you removed.**
- **Video and film artwork** — `python tools/portfolio_media/previews.py` generates WebP previews for logos, posters and stills. It skips thumbnails and existing WebP artwork.
