# MetaScope – image metadata & GPS extractor (web)

A browser-based companion to the `image_metadata_tool` CLI script. Drop in one or more photos and
it shows EXIF tags, GPS coordinates (decimal and DMS, with a Google Maps link), and MD5/SHA-256
integrity hashes — all computed locally. Nothing is uploaded anywhere.

## Run it
Pick one:
- **VS Code:** install the *Live Server* extension, right-click `index.html` → *Open with Live Server*.
- **Any static server:** `npx serve .`, or `python3 -m http.server`, then open the shown URL.
- Opening `index.html` directly works in most browsers; if EXIF parsing or hashing doesn't run,
  use one of the options above instead (some browsers restrict certain APIs on `file://` pages).

## What it shows per photo
- **Integrity hashes:** MD5 and SHA-256 of the exact file bytes.
- **GPS location:** decimal coordinates, DMS format, and a direct Google Maps link — only if the
  photo actually has embedded GPS data.
- **EXIF tags:** camera make/model, timestamps, exposure settings, and any other tags the file carries.
- **Exports:** per-photo TXT/CSV/JSON reports, plus "export all" buttons for CSV/JSON when you've
  loaded more than one photo at once.

## Files
- `app.js` – parses EXIF/GPS (via the `exifr` library, loaded from a CDN) and renders results.
- `hashing.js` – the same hashing core used by the Digest hashing tool (MD5 implemented directly,
  SHA-256 via the browser's Web Crypto API).
- `index.html` / `style.css` – page and styling.

## Notes
- Needs internet access once, to load the `exifr` library from a CDN (`cdn.jsdelivr.net`). Nothing
  else leaves your machine — the actual photo and its metadata are never sent anywhere.
- Photos with their metadata already stripped (e.g. by messaging apps) will correctly show "no
  EXIF tags found" / "no GPS data found" rather than an error.
- A reminder for your own sharing habits: EXIF/GPS data can reveal exactly where and when a photo
  was taken. Strip it first if you don't want that attached to a photo you're posting publicly.
