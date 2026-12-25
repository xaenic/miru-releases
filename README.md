# Miru releases

Public downloads for the Miru Android app (phone and Google TV).

- **App**: get the latest APK from [Releases](https://github.com/xaenic/miru-releases/releases).
  Installed copies update themselves: Miru checks `app/latest.json` and offers the update.
- **Sources**: `sources/` holds the JavaScript sources Miru uses to find episodes and chapters.
  The app downloads new and fixed sources from `sources/index.json` without an app update.

Each source runs in a sandbox inside the app: plain JavaScript plus a small `miru` object
(HTTP requests, HTML parsing, a cache). No file or Java access.

## Disclaimer

Miru does not host, upload, store or own any of the videos, images or other media it shows.
All content is found on and streamed from third-party websites that are not affiliated with
this project, and no media files are kept in this repository or on any server of ours.
All titles, artwork, logos and trademarks belong to their respective owners. Metadata comes
from public services (such as AniList, Cinemeta and Wikidata).

Miru is a free, non-commercial project for personal and educational use. Please support the
official releases and streaming services where you can. If you are a rights holder and want
something removed, contact the website that hosts it; this project has no control over
third-party content.
