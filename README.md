# Miru releases

Public downloads for the Miru Android app (phone and Google TV).

- **App**: get the latest APK from [Releases](https://github.com/xaenic/miru-releases/releases).
  Installed copies update themselves: Miru checks `app/latest.json` and offers the update.
- **Sources**: `sources/` holds the JavaScript sources Miru uses to find episodes and chapters.
  The app downloads new and fixed sources from `sources/index.json` without an app update.

Each source runs in a sandbox inside the app: plain JavaScript plus a small `miru` object
(HTTP requests, HTML parsing, a cache). No file or Java access.
