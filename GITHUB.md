# Kuweka FlowMedia kwenye GitHub

## 1. Hakikisha hakuna siri
- Ufunguo wa API ya video upo kwenye **`.env`** pekee (`FLOW_API_KEY=...`). `.gitignore` inazuia `.env` kupakiwa.
- `config.js` **haina siri**. Firebase config ni ya umma kwa makusudi (angalia `firebase/FIREBASE_SETUP.md`).
- Ukipakia ufunguo kimakosa: uubadilishe mara moja kwenye mtoa huduma wake (kuufuta kwenye GitHub hakutoshi, historia inabaki).
- Angalia kabla ya kupakia: `python3 tools/check_syntax.py` (inatafuta funguo na faili la `.env`).

## 2. Unda repository
Kwenye github.com → **New repository** (chagua **Private** mwanzoni) → usiweke README/.gitignore (zipo tayari).

## 3. Pakia
```bash
cd flowmedia-server
git init
git add .
git status            # hakikisha HAKUNA .env kwenye orodha
git commit -m "FlowMedia: app + server + Firebase rules"
git branch -M main
git remote add origin https://github.com/JINA-LAKO/flowmedia-server.git
git push -u origin main
```

## 4. CI (inaendeshwa yenyewe)
`.github/workflows/ci.yml` inakagua kila `push`: syntax ya Python na JS, utafutaji wa siri, na majaribio yote (`node tests/run_all.js`).
Nyumbani unaweza kuendesha: `node tests/run_all.js` (inahitaji Node 18+).

## 5. Kupeleka mtandaoni kutoka GitHub
Kwenye seva (angalia `deploy/DEPLOY.md`):
```bash
git clone https://github.com/JINA-LAKO/flowmedia-server.git /opt/flowmedia
cd /opt/flowmedia/deploy && cp .env.example .env && nano .env
docker compose up -d --build
```
Kusasisha baadaye: `cd /opt/flowmedia && git pull && cd deploy && docker compose up -d --build`.
(Repo ikiwa Private, tumia *deploy key* au *personal access token* kwenye `git clone`.)

## 6. Railway
Fuata `RAILWAY.md`: unganisha repo hii, weka `FLOW_API_KEY` kwenye Variables, tengeneza domain.

## 7. Firebase
Rules ziko kwenye `firebase/`. Zipakie kwa `firebase deploy` (angalia `firebase/FIREBASE_SETUP.md`).
