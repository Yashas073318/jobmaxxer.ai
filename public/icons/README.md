# Icons

Binary assets aren't part of the code scaffold. Add the extension icons here:

- `icon16.png` (16x16)
- `icon48.png` (48x48)
- `icon128.png` (128x128)

Then wire them into `manifest.json`:

```json
"icons": {
  "16": "icons/icon16.png",
  "48": "icons/icon48.png",
  "128": "icons/icon128.png"
},
"action": {
  "default_popup": "popup/popup.html",
  "default_title": "jobhunter",
  "default_icon": {
    "16": "icons/icon16.png",
    "48": "icons/icon48.png",
    "128": "icons/icon128.png"
  }
}
```

and uncomment the icon copy step in `build.mjs` (`public/icons` -> `dist/icons`).
