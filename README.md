# HSLC Learning Hub (ASSEB HSLC 2027)

Multi-page, mobile-first EdTech web app for Assam Class 10 (ASSEB HSLC 2027) **English** and **Social Science** students — built for smooth Android touch and PC usability.

- **Educator / Founder:** Sabiha Farhin Laskar (**B.A, B.Ed • 5+ yrs of teaching experience**, `+91 60006 22706`, `@sabihafarhin`, `mim.laskar.140@gmail.com`)
- **Developer:** Saidul Laskar (`Kl733993@gmail.com`)

## Project Structure
- `index.html` — Home (Hero, Live Stats, Important Notices, Quick Access, Latest Videos)
- `videos.html` — Video Lectures with YouTube-style player, circular loading animation, 10s double-tap seek, mini-player, likes & comments
- `ebooks.html` — JSON-based Interactive eBooks & Notes Reader (chapters, key points, Q&A, font size controls, no broken PDF links)
- `mock.html` — Subject-Wise Mock Tests, Quiz Runner, Official Scorecard & Saved History
- `chat.html` — WhatsApp-style Group Chat with group DP (`assets/group-dp.jpg`), speech tails, sent/delivered/blue ticks, date pills & group info
- `contact.html` — Founder/Educator card (`B.A, B.Ed • 5+ yrs of teaching experience`), Developer credit & protected photo viewer
- `admin.html` — PIN-protected Admin Studio (default PIN: `2027`) with full site control, student phone registry, thumbnail uploads, JSON eBook publishing, chat moderation & MCQ import
- `css/styles.css` — Shared external stylesheet
- `js/common.js`, `js/home.js`, `js/videos.js`, `js/ebooks.js`, `js/mock.js`, `js/chat.js`, `js/contact.js`, `js/admin.js` — Modular external JavaScript files
- `assets/group-dp.jpg` — Group chat profile photo (optional: drop `profile.jpg` into `assets/profile.jpg` for the developer portrait)

## Firebase Realtime Database Rules
Paste these rules in Firebase Console → Realtime Database → Rules:
```json
{
  "rules": {
    "phoneRegistry": { ".read": true, ".write": true },
    "users": { ".read": true, ".write": true },
    "siteConfig": { ".read": true, ".write": true },
    "notices": { ".read": true, ".write": true },
    "videos": { ".read": true, ".write": true },
    "videoLikes": { ".read": true, ".write": true },
    "videoComments": { ".read": true, ".write": true },
    "ebooks": { ".read": true, ".write": true },
    "mockTests": { ".read": true, ".write": true },
    "results": { ".read": true, ".write": true },
    "publicChat": { ".read": true, ".write": true }
  }
}
```
