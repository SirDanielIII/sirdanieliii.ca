# Photo and artwork previews

Run commands from the repository root. Install Pillow once per Python environment.

```powershell
python -m pip install -r tools/photography/requirements.txt
```

Choose a file, folder or batch below. Quote paths containing spaces. `--previews` updates the photo JSON and creates missing or outdated WebPs.

## Portfolio photos

| Task | Command |
| --- | --- |
| One photo | `python tools/photography/generate.py --previews public/portfolio/photography/landscapes/cn_tower.jpg` |
| Selected photos | `python tools/photography/generate.py --previews public/portfolio/photography/landscapes/cn_tower.jpg public/portfolio/photography/landscapes/ottawa_river.jpg` |
| One category | `python tools/photography/generate.py --previews public/portfolio/photography/landscapes` |
| Check all categories without writing | `python tools/photography/generate.py --all --previews --dry-run` |
| All [configured categories](../public/scripts/photography/config.json) | `python tools/photography/generate.py --all --previews` |

**To keep a photo unlisted**, rename `name.json` to `name.json.disabled`. The generator skips it. Deleting the JSON lets the next batch recreate it.

## Guide photos

| Task | Command |
| --- | --- |
| One photo | `python tools/photography/generate.py --previews public/guides/documentation/local-ai-infrastructure/photos/rtx-5090.jpg` |
| One guide | `python tools/photography/generate.py --previews public/guides/recipes/moms-sweet-and-sour-pork/photos` |
| All guides | `python tools/photography/generate.py --guides --previews` |

## Homepage and artwork

| Task | Command |
| --- | --- |
| Homepage photo | `python tools/photography/generate.py --previews public/SD_NAS.JPG` |
| Video and film artwork (WebP only) | `python tools/portfolio_media/previews.py` |

## Photo options

| Task | Command |
| --- | --- |
| Update JSON only | `python tools/photography/generate.py public/SD_NAS.JPG` |
| Rebuild an up-to-date preview | `python tools/photography/generate.py --force public/SD_NAS.JPG` |
| Replace saved camera settings and date from EXIF | `python tools/photography/generate.py --refresh-exif public/SD_NAS.JPG` |

Add `--dry-run` to any photo command to check changes first. Saved camera settings and dates take priority when the filename, type, size and dimensions match. `--refresh-exif` clears any capture fields missing from the original.

Edit `title`, `description` and `weighting` in the JSON. For guide photos, write the alt text once in the HTML `<img alt="…">`. For portfolio and homepage photos, edit `alt` in the JSON. Reruns preserve those edits.

[Deploy](publishing.md) the original, JSON and WebP together. Git ignores the originals and previews in guide and portfolio photo folders.
