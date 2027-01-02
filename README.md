# ZyvoPlay

Videos, Shorts, Live (gift lives, guests on stage), public accounts, shop & ads — one web app, one small Python server, Firebase for data.

| Part | What it is |
|---|---|
| `index.html` | The whole app (no build step). Works offline-demo or online with Firebase |
| `server.py` | Python 3 (standard library only): serves the app, proxies the videos API (key stays on the server), relays Live signalling, gives TURN credentials |
| `firebase/` | Firestore + Storage **security rules**, indexes, setup guide (Swahili) |
| `Dockerfile`, `railway.json` | One-click style deploy on **Railway** (see `RAILWAY.md`) |
| `deploy/` | Docker Compose for your own server: app + HTTPS (Caddy) + TURN (coturn) |
| `apk/` | Build an Android APK with Capacitor |
| `tests/`, `tools/`, `.github/` | Automated tests, secret scan, CI |

## Quick start (local)
```bash
cp .env.example .env        # put FLOW_API_KEY=... inside
python3 server.py           # Windows: python server.py   (or double-click start.bat)
# open http://localhost:8000
```
Without Firebase set up the app still works in **offline demo** mode. To save data online follow `firebase/FIREBASE_SETUP.md`.

## What it does
- **Shorts** (up to **7 minutes**), normal **videos**, **live** (gift lives, guests on stage), **public accounts**, shop & ads.
- **Videos are stored through the videos API** (shorts and normal videos in their own sections); the secret key stays on the server.
- **Interests like TikTok:** first-run "What would you like to watch?" (pick 3+ of 27 categories). Every upload is **filed into a category automatically** (English + Swahili keywords) and the feed **learns** from what you watch, like and follow, so you get more of it.

- **Black by default** (Light/Auto are in Settings).
- **Library first:** the app pulls as many videos as the API gives (up to 500 per load) and shows them ALL while the app is small. Only after the community has `startReducingAfter` (200) videos+shorts does it start hiding library videos (never below `minApiVideos`).
- **Search:** category-aware (searching "football" finds Swahili "mpira" videos), plus an optional **AI / web search** button (see below).

## Ads (AdMob, Android/iOS app only)
Shorts: an ad after every 10 videos. Normal videos: an ad before and after each video. Works inside the **APK** only (AdMob has no web SDK); the Railway/web version shows no ads. Test ids are preconfigured; see `apk/ADMOB.md` before you release.

Ads also work when the website is wrapped by the AppMint builder (Ad Control: Developer-controlled): see `apk/APPMINT.md`.

- **Share links:** every uploaded video has `https://DOMAIN/v/<id>`.
- **Live:** live stream (chat, guests) and broadcast (one-way, viewer count only).
- **Payments:** shown as "Coming soon" (`paymentsOpen: true` in config.js turns them back on).

- **Create a Short / Record / AI Studio:** camera recording, Video Editor, costs shown before every AI job, Send to Shorts (see RAILWAY.md, AI Studio).

## AI / web search
The Hifadhi document I was given only describes uploading, so I could not find the AI endpoint. `server.py` has a connector that stays OFF until you set `FLOW_AI_SEARCH_URL` (GET with `?q=&limit=`, or POST with `FLOW_AI_SEARCH_METHOD=POST` and a `FLOW_AI_SEARCH_BODY` template). Results (videos from the API and links from the web) are shown under "AI results". Send me the endpoint's documentation and I will match it exactly.

## Deploy path: GitHub -> Railway
`GITHUB.md` (push) -> `RAILWAY.md` (deploy) -> `firebase/FIREBASE_SETUP.md` (data) -> `apk/BUILD_APK.md` (Android).

## Status — please read
- Everything is covered by automated tests that use **simulated** Firebase, WebRTC and browser pieces. It has **not** been run against real Firebase, real cameras, or real phones. Test before going public.
- Wallet, payments, gifts and coins are **simulated** and stay on each device. Real money needs a payment provider and server-side checks.
- Category detection is keyword-based (not AI image analysis); it can be wrong, and the uploader can pick a category instead of Auto.
- Anyone using your server can upload videos to your API storage (size + per-IP limits only). Require login + token checks before going wide.
- Live is peer-to-peer: about 5–10 viewers per live. More needs an SFU (e.g. LiveKit).
- `firebase/firestore.rules` was written carefully but not run in the emulator.

## Docs (Swahili)
`RAILWAY.md` · `GITHUB.md` · `firebase/FIREBASE_SETUP.md` · `deploy/DEPLOY.md` · `apk/BUILD_APK.md`
