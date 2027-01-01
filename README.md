# HSLC Learning Hub (ASSEB HSLC 2027)

Fast, mobile-first EdTech web app for Assam Class 10 (ASSEB HSLC 2027) **English** and **Social Science** students.

- **Educator / Founder:** Sabiha Farhin Laskar (`+91 60006 22706`, `@sabihafarhin`, `mim.laskar.140@gmail.com`)
- **Developer:** Saidul Laskar (`Kl733993@gmail.com`)

## Files in This Repository
- `index.html` — Public student app (Home, Subjects, Video Lectures, eBooks, Daily Mock Tests, Educator & Contact)
- `admin.html` — Private PIN-protected Admin Studio (default PIN: `2027`) to publish Videos, eBooks/PDFs, and Mock Test MCQs live to Firebase
- `profile.jpg` — Optimized developer portrait for the protected viewer
- `manifest.json` — Android PWA manifest for Add-to-Home-Screen support
- `.nojekyll` — Disables Jekyll on GitHub Pages for instant deployment

## Deploy to GitHub Pages (1 Minute)
1. Upload all files inside this folder directly to the root of your GitHub repository.
2. Go to **Repository Settings → Pages → Deploy from a branch (`main` / `/root`)**.
3. Open `https://<username>.github.io/<repo>/` for the Student App and `.../admin.html` (kept private) to publish new content.

## Firebase Realtime Database Rules
Paste these rules in Firebase Console → Realtime Database → Rules:
```json
{
  "rules": {
    "videos": { ".read": true, ".write": true },
    "ebooks": { ".read": true, ".write": true },
    "mockTests": { ".read": true, ".write": true }
  }
}
```
