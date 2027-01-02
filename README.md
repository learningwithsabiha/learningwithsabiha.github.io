# HSLC Learning Hub — ASSEB Class 10 (2027)

Multi-page web application with external CSS (`styles.css`) and modular JS (`common.js`, `home.js`, `videos.js`, `ebooks.js`, `mock.js`, `chat.js`, `contact.js`, `admin.js`).

## How to Deploy on GitHub Pages (Zero Path Errors)
1. Extract this ZIP — **all files are already at the root** (no subfolders needed).
2. Upload all extracted files directly to the root of your GitHub repository.
3. Enable **Settings → Pages → Branch: `main` / `/ (root)`**.
4. Open your GitHub Pages URL — `index.html`, `videos.html`, `ebooks.html`, `mock.html`, `chat.html`, `contact.html`, and `admin.html` all link seamlessly.

## Optional Developer Photo
- Drop your portrait image as `profile.jpg` in the same root folder if you want it shown on the Contact page (otherwise an `SL` badge displays automatically).

## Recommended Firebase Realtime Database Rules
```json
{
  "rules": {
    "phoneRegistry": { ".read": true, ".write": true },
    "users":         { ".read": true, ".write": true },
    "siteConfig":    { ".read": true, ".write": true },
    "notices":       { ".read": true, ".write": true },
    "videos":        { ".read": true, ".write": true },
    "videoLikes":    { ".read": true, ".write": true },
    "videoComments": { ".read": true, ".write": true },
    "ebooks":        { ".read": true, ".write": true },
    "mockTests":     { ".read": true, ".write": true },
    "mcqs":          { ".read": true, ".write": true },
    "results":       { ".read": true, ".write": true },
    "publicChat":    { ".read": true, ".write": true }
  }
}
```
