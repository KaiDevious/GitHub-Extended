## 0.9.2
- Added an automatic check for saved repositories when opening a GitHub profile's repositories page.
- Repositories are removed from saved folders only when GitHub confirms they return HTTP 404; other errors leave folder data unchanged.

## 0.9.1
- Replaced emoji folder glyphs with CSS-drawn folder icons for broader browser compatibility.
- Replaced the full-width plus and checkmark characters with basic text labels.

## 0.9.0
- Refined the Folders panel with a cleaner GitHub-native appearance and spacing.
- Added a manual `owner/repository` field and folder selector for adding repositories directly.
- Existing repositories can be reassigned through the folder selector beside each repository.
- Updated the userscript update and download source to GitHub Extended.

# Changelog

## 0.2.0
- Added a manual and startup update check against the repository's latest manifest.
- Added an update status panel and a link to the repository update page.
- Documented the manual replacement and reload steps required for unpacked installs.

## 0.1.0
- Initial folder organizer with nested folders, repository saving, search, and local storage.
