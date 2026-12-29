#!/usr/bin/env python3
"""Generate editable photo JSON. Add --previews to create missing or outdated WebPs."""

import argparse
from collections import Counter
from datetime import datetime
import json
import math
import os
from pathlib import Path
import re
import struct
import sys
import tempfile
import warnings

from PIL import Image, ImageOps


PROJECT = Path(__file__).resolve().parents[2]
PUBLIC = PROJECT / "public"
ROOT = PROJECT / "public/portfolio/photography"
CONFIG = PROJECT / "public/scripts/photography/config.json"
EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".avif", ".tif", ".tiff", ".gif", ".bmp"}
CURATED = ("title", "description", "alt", "weighting")
METERING = {0: "Unknown", 1: "Average", 2: "Center-weighted", 3: "Spot",
            4: "Multi-spot", 5: "Pattern", 6: "Partial", 255: "Other"}


def number(value, *, positive=False):
    """EXIF rationals, zero denominators and malformed values share a null fallback."""
    try:
        if isinstance(value, (tuple, list)):
            value = value[0] if len(value) == 1 else value[0] / value[1]
        result = float(value)
        return result if math.isfinite(result) and (not positive or result > 0) else None
    except (TypeError, ValueError, ZeroDivisionError, OverflowError, IndexError):
        return None


def text(value):
    if isinstance(value, bytes):
        value = value.decode("utf-8", errors="replace")
    return value.strip(" \x00") if isinstance(value, str) else None


def camera(maker, model):
    maker, model = text(maker), text(model)
    # Makers sometimes repeat their name in Model (e.g. NIKON CORPORATION / NIKON D70s).
    short_maker = re.sub(r"\s+(corporation|corp\.?|inc\.?)$", "", maker or "", flags=re.I)
    display = model if model and model.lower().startswith(short_maker.lower()) else " ".join(
        part for part in (short_maker, model) if part
    )
    return display or None


def date_taken(value, offset):
    # Preserve the camera's local time; never invent a timezone or use filesystem dates.
    try:
        parsed = datetime.strptime(text(value) or "", "%Y:%m:%d %H:%M:%S").isoformat()
        zone = text(offset)
        if zone and re.fullmatch(r"[+-](?:0\d|1[0-4]):[0-5]\d", zone):
            parsed += zone
        return parsed
    except ValueError:
        return None


def flash_mode(value):
    flags = number(value)
    if flags is None or not 0 <= flags <= 127:
        return None
    flags = int(flags)
    label = "Flash fired" if flags & 1 else "No flash"
    return label + (" (Auto)" if (flags >> 3) & 3 == 3 else "")


def extract(path):
    """Read headers/EXIF without decoding full-resolution pixel data or retaining GPS."""
    metadata = {
        "file": {"type": None, "size_bytes": path.stat().st_size},
        "image": {"width": None, "height": None},
        "capture": {
            "date_taken": None, "camera": camera(None, None), "f_stop": None,
            "exposure_time_seconds": None, "iso_speed": None, "exposure_bias_ev": None,
            "focal_length_mm": None, "max_aperture_apex": None, "metering_mode": None,
            "flash_mode": None, "focal_length_35mm": None,
        },
    }
    try:
        with warnings.catch_warnings(record=True), Image.open(path) as image:
            metadata["file"]["type"] = image.format
            width, height = image.size
            metadata["image"].update(width=width, height=height)
            try:
                tags = image.getexif()
                # Some formats flatten EXIF. Prefer the dedicated capture IFD when present.
                capture = dict(tags)
                capture.update(tags.get_ifd(34665))
                if tags.get(274) in (5, 6, 7, 8):
                    metadata["image"].update(width=height, height=width)
                iso = number(capture.get(34855, capture.get(34867)), positive=True)
                metadata["capture"] = {
                    "date_taken": date_taken(capture.get(36867), capture.get(36881)),
                    "camera": camera(tags.get(271), tags.get(272)),
                    "f_stop": number(capture.get(33437), positive=True),
                    "exposure_time_seconds": number(capture.get(33434), positive=True),
                    "iso_speed": int(iso) if iso is not None else None,
                    "exposure_bias_ev": number(capture.get(37380)),
                    "focal_length_mm": number(capture.get(37386), positive=True),
                    # Keep the EXIF value; the runtime loader owns the display conversion.
                    "max_aperture_apex": number(capture.get(37381)),
                    "metering_mode": METERING.get(number(capture.get(37383))),
                    "flash_mode": flash_mode(capture.get(37385)),
                    "focal_length_35mm": number(capture.get(41989), positive=True),
                }
            except (OSError, ValueError, TypeError, OverflowError, SyntaxError, KeyError, IndexError, struct.error) as error:
                print(f"Warning: incomplete EXIF for {path.name}: {error}", file=sys.stderr)
    except (OSError, ValueError, TypeError, SyntaxError, struct.error, Image.DecompressionBombError) as error:
        print(f"Warning: image metadata unavailable for {path.name}: {error}", file=sys.stderr)
    return metadata


def display_title(path):
    # Camera counters provide no accessible description; leave a neutral title to curate later.
    if re.match(r"^(?:dsc[fn]?|img|pxl|dji)[_-]?\d", path.stem, flags=re.I):
        return "Untitled photograph"
    title = re.sub(r"[_-]+", " ", path.stem).strip().capitalize()
    return title or "Untitled photograph"


def is_guide_folder(folder):
    root = PUBLIC.resolve() / "guides"
    if folder.name != "photos" or not folder.is_relative_to(root):
        return False
    parts = folder.parent.relative_to(root).parts
    page = folder.parent / "index.html"
    return (len(parts) >= 2 and all(re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", part) for part in parts)
            and page.is_file() and not page.is_symlink())


def is_preview(path):
    return path.suffix.lower() == ".webp" and path.name.lower().startswith("preview-")


def is_photo_folder(folder, categories):
    return (folder.parent == ROOT.resolve() and folder.name in categories) or is_guide_folder(folder)


def folder_photos(folder):
    # Both the previews/ subfolder and standalone preview-*.webp files are outputs.
    return sorted(path for path in folder.iterdir() if path.suffix.lower() in EXTENSIONS
                  and not is_preview(path) and not path.is_symlink() and path.is_file())


def original_path(path, categories, stem_counts=None):
    resolved = path.resolve(strict=True)
    folder = resolved.parent
    if (path.is_symlink() or path.parent.is_symlink() or not (folder == PUBLIC.resolve() or is_photo_folder(folder, categories))
            or not resolved.is_file() or resolved.suffix.lower() not in EXTENSIONS or is_preview(resolved)):
        raise ValueError("Use an original in public/, a configured photography category or a guide's photos/ folder.")
    # Match Photography\validImageFilename in public/scripts/photography/catalog.php.
    if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_. -]*", resolved.stem) or ".." in resolved.name:
        raise ValueError("Use letters, digits, spaces, underscores, hyphens and single dots. Start with a letter or digit.")
    # Count once per folder per run, even when processing a long list of individual files.
    if stem_counts is None:
        stem_counts = {}
    if folder not in stem_counts:
        stem_counts[folder] = Counter(photo.stem.lower() for photo in folder_photos(folder))
    if stem_counts[folder][resolved.stem.lower()] > 1:
        raise ValueError("Originals in one category must have unique basenames so their JSON and previews cannot collide.")
    return resolved


def originals(categories):
    """Validate configured directories before listing, so authoring also ignores escaping symlinks."""
    paths = []
    for category in categories:
        if not re.fullmatch(r"[a-z0-9][a-z0-9_-]*", category):
            raise ValueError("Invalid photography category configuration.")
        folder = ROOT / category
        if not folder.exists():
            continue
        if folder.is_symlink() or not folder.is_dir() or folder.resolve().parent != ROOT.resolve():
            raise ValueError("Photography category is outside its source root.")
        paths.extend(folder_photos(folder))
    return paths


def guide_originals():
    """Find originals in published guide folders, including nested guides."""
    paths = []
    for folder in sorted((PUBLIC / "guides").rglob("photos")):
        if not folder.is_symlink() and folder.is_dir() and is_guide_folder(folder):
            paths.extend(folder_photos(folder))
    return paths


def selected_photos(inputs, categories):
    """Expand only explicit category and guide photo folders, never the whole public tree."""
    paths = []
    for path in inputs:
        if not path.is_dir():
            paths.append(path)
            continue
        folder = path.resolve()
        if path.is_symlink() or not is_photo_folder(folder, categories):
            raise ValueError(f"Expected a portfolio category or a guide's photos/ folder: {path}")
        paths.extend(folder_photos(folder))
    return list(dict.fromkeys(path.absolute() for path in paths))


def atomic_json(path, data, *, dry_run=False):
    encoded = json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
    if path.exists() and path.read_text(encoding="utf-8") == encoded:
        return False
    if dry_run:
        return True
    descriptor, temporary = tempfile.mkstemp(prefix=".photo-", suffix=".tmp", dir=path.parent)
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8", newline="\n") as handle:
            handle.write(encoded)
            handle.flush()
            os.fsync(handle.fileno())
        os.chmod(temporary, 0o644)
        os.replace(temporary, path)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)
    return True


def write_preview(path, preview):
    preview.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(path) as original:
        # A square bound works in either orientation. Resize before transposing so the
        # JPEG decoder can downsample and we avoid copying a full-resolution image.
        image = original
        if original.mode not in ("RGB", "RGBA"):
            alpha = "A" in original.getbands() or "transparency" in original.info
            image = original.convert("RGBA" if alpha else "RGB")
        image.thumbnail((1920, 1920), Image.Resampling.LANCZOS)
        image = ImageOps.exif_transpose(image)
        with tempfile.NamedTemporaryFile(prefix=".preview-", suffix=".tmp", dir=preview.parent, delete=False) as handle:
            temporary = Path(handle.name)
        try:
            image.save(temporary, format="WEBP", quality=82, method=6)
            temporary.chmod(0o644)
            temporary.replace(preview)
        finally:
            temporary.unlink(missing_ok=True)


def keep_capture_edits(path, existing, metadata):
    # Some originals have no EXIF. Their dates and camera settings were entered in the JSON.
    old = existing.get("metadata")
    if (existing.get("filename") != path.name or not isinstance(old, dict)
            or old.get("file") != metadata["file"] or old.get("image") != metadata["image"]):
        return
    capture = old.get("capture")
    if isinstance(capture, dict):
        for key in metadata["capture"]:
            if capture.get(key) is not None:
                metadata["capture"][key] = capture[key]


def generate(path, *, overwrite_curated=False, preview_path=None, create_previews=False,
             force=False, dry_run=False, refresh_exif=False):
    """Return the outputs changed or planned, or None for a disabled photo."""
    sidecar = path.with_suffix(".json")
    if path.with_suffix(".json.disabled").exists():
        return None
    if sidecar.is_symlink():
        raise ValueError("Photo JSON must not be a symbolic link.")
    existing = {}
    if sidecar.exists():
        try:
            existing = json.loads(sidecar.read_text(encoding="utf-8"))
            if not isinstance(existing, dict):
                raise ValueError("Expected a JSON object")
        except (ValueError, OSError) as error:
            # Never destroy an unreadable file that could contain manually curated copy.
            if not overwrite_curated:
                raise ValueError(f"Repair {sidecar.name} or explicitly use --overwrite-curated: {error}") from error
            existing = {}
    # Header extraction only runs during authoring. No source fingerprints or duplicate
    # raw fields need to live in the public JSON; identical output still avoids a write.
    metadata = extract(path)
    if metadata["image"]["width"] is None and (sidecar.exists() or create_previews or force):
        raise ValueError("Unreadable image header. Existing JSON and WebP files were left in place.")
    if not refresh_exif:
        keep_capture_edits(path, existing, metadata)
    parent = path.parent.resolve()
    standalone = parent / f"preview-{path.stem}.webp"
    standard = parent / "previews" / standalone.name
    preview = preview_path
    if preview is None:
        # Retain authored preview choices; also recognize the standalone home preview.
        authored = existing.get("preview_filename")
        if isinstance(authored, str):
            preview = path.parent / authored
        else:
            preview = standalone if parent == PUBLIC.resolve() or standalone.is_file() else standard
    preview = preview.absolute()
    if preview not in (standard, standalone) or preview.is_symlink() or preview.parent.is_symlink():
        raise ValueError("Use previews/preview-<original stem>.webp or preview-<original stem>.webp beside the original.")
    changes = []
    rebuild = force or (create_previews and (not preview.is_file() or preview.stat().st_mtime_ns < path.stat().st_mtime_ns))
    if rebuild:
        if not dry_run:
            write_preview(path, preview)
        changes.append("WebP")
    data = {
        "filename": path.name,
        "preview_filename": preview.relative_to(parent).as_posix() if rebuild or preview.is_file() else None,
        "title": display_title(path), "description": "", "alt": "", "weighting": 0,
        "metadata": metadata,
    }
    if not overwrite_curated:
        for key in CURATED:
            if key in existing:
                data[key] = existing[key]
    # Guide authors write alt text in the HTML. Keep any earlier curated text as a fallback.
    if is_guide_folder(parent) and not (isinstance(data["alt"], str) and data["alt"].strip()):
        del data["alt"]
    if atomic_json(sidecar, data, dry_run=dry_run):
        changes.append("JSON")
    return changes


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("photos", nargs="*", type=Path, help="Original files, portfolio category folders or guide photos/ folders")
    batch = parser.add_mutually_exclusive_group()
    batch.add_argument("--all", action="store_true", help="Process direct originals in configured portfolio categories only")
    batch.add_argument("--guides", action="store_true", help="Process originals in guide photos/ folders only")
    parser.add_argument("--overwrite-curated", action="store_true", help="Explicitly reset title, description, alt and weighting")
    parser.add_argument("--preview", type=Path, help="Override the preview path for one photo")
    parser.add_argument("--previews", action="store_true", help="Create missing/stale WebP previews (originals are never changed)")
    parser.add_argument("--force", action="store_true", help="Rebuild WebP previews even when current (implies --previews)")
    parser.add_argument("--dry-run", action="store_true", help="List planned changes without writing any files")
    parser.add_argument("--refresh-exif", action="store_true", help="Replace saved capture data with the current file's EXIF")
    args = parser.parse_args(argv)
    if (args.all or args.guides) and args.photos:
        parser.error("Supply image paths or a batch option, not both")
    if not (args.photos or args.all or args.guides):
        parser.error("Choose a file, folder, --all (portfolio) or --guides")
    if args.preview and (len(args.photos) != 1 or args.photos[0].is_dir()):
        parser.error("--preview requires exactly one original image")
    try:
        categories = json.loads(CONFIG.read_text(encoding="utf-8"))
        if args.guides:
            paths = guide_originals()
        elif args.all:
            paths = originals(categories)
        else:
            paths = selected_photos(args.photos, categories)
    except (OSError, ValueError) as error:
        parser.error(str(error))

    if args.dry_run:
        print("Dry run. No files will be written.")
    changed = unchanged = disabled = failed = 0
    stem_counts = {}
    for path in paths:
        label = path.relative_to(PROJECT) if path.is_relative_to(PROJECT) else path
        try:
            changes = generate(original_path(path, categories, stem_counts), overwrite_curated=args.overwrite_curated,
                               preview_path=args.preview, create_previews=args.previews, force=args.force,
                               dry_run=args.dry_run, refresh_exif=args.refresh_exif)
            if changes is None:
                disabled += 1
                print(f"Skipped {label} (.json.disabled)")
            elif changes:
                changed += 1
                print(f"{label}: {', '.join(changes)}")
            else:
                unchanged += 1
        except (OSError, ValueError, Image.DecompressionBombError) as error:
            failed += 1
            print(f"Could not process {label}: {error}", file=sys.stderr)
    action = "would change" if args.dry_run else "changed"
    print(f"Photos: {changed} {action}, {unchanged} unchanged, {disabled} disabled, {failed} failed.")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
