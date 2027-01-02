# Kupeleka ZyvoPlay kwenye Railway (kutoka GitHub)

Railway inajenga na kuendesha repo yako kiotomatiki kila unapofanya `git push`, na inakupa anwani ya **HTTPS** bila kazi ya ziada.

> **Haijajaribiwa kwenye Railway halisi** (sina akaunti wala mtandao hapa). `Dockerfile`, `railway.json` na `Procfile` ni za kawaida, na `server.py` inajaribiwa na majaribio ya kiotomatiki, lakini ukikwama nakili ujumbe wa kosa kutoka *Deployments → Logs* nikusaidie.

## Hatua

### 1. Weka kwenye GitHub
Fuata `GITHUB.md` (hatua 1–3). Hakikisha `.env` HAIKO kwenye repo.

### 2. Unda mradi
1. Nenda **railway.com** → **Login with GitHub**.
2. **New Project → Deploy from GitHub repo** → ruhusu Railway kuona repo → chagua `flowmedia-server`.
3. Railway itaona `Dockerfile` (na `railway.json`) na kuanza kujenga. Subiri hadi iwe *Active*.

### 3. Weka siri (Variables)
Service → **Variables → New Variable**:

| Jina | Thamani | Lazima? |
|---|---|---|
| `FLOW_API_KEY` | ufunguo wa API ya video (`hf_...`) | **Ndiyo** |
| `UPLOAD_MAX_MB` | ukubwa wa juu wa video, mfano `500` | hapana (chaguo-msingi 500) |
| `RATE_UPLOAD` | upakiaji kwa saa kwa kila mtu, mfano `20` | hapana |
| `ALLOW_ORIGIN` | `*` (chaguo-msingi) au anwani ya app yako | hapana |
| `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL` | seva ya TURN ya mtoa huduma wa nje (angalia chini) | hapana |
| `FLOW_AI_SEARCH_URL` | anwani ya AI/utafutaji wa API ya Hifadhi (utafutaji wa AI unawaka ukiiweka) | hapana |
| `FLOW_AI_SEARCH_METHOD`, `_PARAM`, `_BODY`, `RATE_SEARCH` | jinsi ya kuiita (GET au POST), jina la parameta, kiolezo cha JSON, kikomo cha utafutaji kwa dakika | hapana |

`PORT` na `TRUST_PROXY` huwekwa kiotomatiki (Railway inaweka `PORT`; seva inajua iko nyuma ya proxy ya Railway).
**Usiweke** ufunguo wa API kwenye `config.js` wala kwenye GitHub.

### 4. Pata anwani ya umma
Service → **Settings → Networking → Generate Domain**. Utapata kitu kama `https://flowmedia-production.up.railway.app`.

### 5. Kagua
- `https://ANWANI/healthz` → `{"ok": true}`
- `https://ANWANI/api/videos?limit=3` → orodha ya video (au kosa lenye sababu)
- `https://ANWANI/live/ice` → orodha ya ICE servers
- Fungua `https://ANWANI` kwenye simu: skrini ya kuchagua mapendeleo, kisha Home.

### 6. Firebase: ruhusu anwani hii
- Firebase Console → **Authentication → Settings → Authorized domains** → ongeza `ANWANI` (bila `https://`).
- Google Cloud Console → **Credentials** → ufunguo wa kivinjari → *HTTP referrers* → ongeza `https://ANWANI/*`.
(Angalia `firebase/FIREBASE_SETUP.md`.)

### 7. APK
Kwenye `apk/config.apk.js` weka `serverUrl: "https://ANWANI"`, kisha fuata `apk/BUILD_APK.md`.

### 8. Kusasisha
`git push` kwenda `main` → Railway inajenga upya yenyewe (*Deployments*).

## Jinsi video zinavyohifadhiwa (kupitia API ile ile)
- **Short** → faili linaitwa `FM-S__<kategoria>__<mtu>__<maelezo>.mp4` na linakwenda sehemu ya Shorts.
- **Video ya kawaida** (Creator Studio) → `FM-V__...` na inakwenda Home.
- **Video ndani ya post** → `FM-P__...` (huhifadhiwa tu, haionekani kwenye orodha za Home/Shorts).
- Video za maktaba (zisizo na `FM-`) zinaendelea kuonekana Home na hupangwa kwenye kategoria kwa jina lake.
- Short ina kikomo cha **dakika 7** (faili hadi MB 500).
- Upakiaji: kivinjari kinaomba kibali kutoka kwa seva yako → kinapakia faili **moja kwa moja** kwenye hifadhi ya API (ufunguo hauonekani) → seva inathibitisha. Ikiwa hifadhi inazuia kivinjari (CORS), faili linapita kwenye seva yako.

## Maktaba ya video na utafutaji wa AI
- **Video nyingi iwezekanavyo:** app inavuta hadi video 500 kutoka API na kuzionyesha **zote** wakati jamii bado ni ndogo. Inaanza kupunguza tu ukifika `startReducingAfter` (chaguo-msingi 200 video+shorts za watu); kila video ya ziada ya jamii inaficha 2 za maktaba, kamwe chini ya `minApiVideos` (20). Mipangilio iko kwenye `config.js`.
- **Utafutaji wa AI:** hati ya Hifadhi niliyopewa inaeleza upakiaji tu; sikuona endpoint ya AI/utafutaji. Kiunganishi kipo lakini **kimezimwa** hadi uweke `FLOW_AI_SEARCH_URL`. Nitumie maelezo ya endpoint hiyo (URL, njia, mfano wa ombi na jibu) nikiboreshe.

## Vikomo na tahadhari
- **Railway haina UDP**, kwa hiyo huwezi kuendesha seva ya TURN (coturn) hapo. Live kati ya mitandao tofauti inaweza kushindwa kwa baadhi ya watu. Suluhisho: tumia mtoa huduma wa TURN (mfano Metered, Cloudflare, Twilio) na uweke `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL`.
- **Replica moja tu** (`numReplicas: 1`): ujumbe wa Live na vibali vya upakiaji vimo kwenye kumbukumbu ya seva. Ukiongeza replica, zitaharibika.
- **Faili kupitia seva** (njia ya akiba) linahesabiwa kwenye matumizi ya Railway; njia ya kawaida (moja kwa moja kwenye hifadhi) haihesabiwi.
- **Matumizi mabaya:** mtu yeyote anayetumia app yako anaweza kupakia video kwenye hifadhi ya API yako kupitia seva hii. Kuna kikomo cha ukubwa na cha upakiaji kwa saa kwa kila IP, lakini si ulinzi kamili. Fuatilia matumizi ya hifadhi; ulinzi wa kweli ni kuhitaji kuingia (Firebase) na kuthibitisha tokeni kwenye seva (haijafanywa).
- **Gharama:** Railway ina mkopo wa majaribio kisha mpango wa kulipa kadri unavyotumia. Angalia *Usage*.
- **Data nyingine** (posts, akaunti, ujumbe) ziko Firebase, si Railway.

## Matatizo ya kawaida
| Dalili | Suluhisho |
|---|---|
| Build inashindwa | *Logs*: hakikisha `Dockerfile` ipo kwenye mzizi wa repo |
| Healthcheck inashindwa | Seva lazima isikilize `PORT` (inafanya hivyo); tazama *Logs* |
| `API key is not set on the server` | Weka `FLOW_API_KEY` kwenye Variables, kisha *Redeploy* |
| Video za API hazipakiwi | `/api/videos?limit=3` kwenye kivinjari inaonyesha sababu; `python check_api.py` kwenye kompyuta yako |
| `429 Too many` | Ongeza `RATE_API` / `RATE_UPLOAD` kwenye Variables |
| Kuingia kunakataa | Ongeza anwani kwenye Firebase *Authorized domains* |
| Live haionekani kwa wengine | Seva moja tu na TURN; angalia sehemu ya vikomo |

## Upakiaji kwenye mtandao hafifu na idadi ya views
- **Upakiaji:** kwenye mtandao mzuri video inaenda moja kwa moja kwenye hifadhi. Kwenye 2G/3G, ikizimwa au ikichelewa, app inatuma **vipande vidogo** kupitia seva yako; kila kipande kinarudiwa chenyewe kikishindwa, na ukubwa wake unabadilika kulingana na kasi. Seva inapeleka video nzima kwenye hifadhi mwishoni. Faili za muda ziko kwenye diski ya muda ya Railway.
- **Views:** zinahesabiwa mara moja kwa kila mtazamaji kwa kila video kila saa 6, zinahifadhiwa kwenye simu **na** kwenye seva (`data/views.json`). Ili zisipotee kwenye **redeploy**, ongeza **Volume** kwenye huduma ya Railway na uweke `DATA_DIR` iwe njia ya volume hiyo (kwa mfano `/data`). Bila volume, idadi ya views ya seva inaanza upya kila redeploy (ya simu inabaki).

## Video za nje hazije? Fungua ukurasa wa uchunguzi
Fungua `https://DOMAIN-YAKO/api/status` kwenye kivinjari. Unaonyesha kama ufunguo (`FLOW_API_KEY`) umewekwa, kama API ya video inajibu, na **sababu kwa Kiswahili/Kiingereza** pamoja na hatua ya kuchukua. Haionyeshi ufunguo wenyewe.
- `key_set: false` → weka `FLOW_API_KEY` kwenye Railway > Variables kisha Redeploy.
- `http: 401` → ufunguo si sahihi au ulibadilishwa; weka wa sasa.
- `videos: OK` lakini app bado haionyeshi → kwenye APK angalia `serverUrl` ndani ya `apk/config.apk.js` (lazima iwe domain yako ya Railway).
- Toleo la hakiki ndani ya Claude (artifact) **haliwezi kamwe** kufikia video za nje; linafanya kazi kwenye Railway/APK tu.

## Kasi, viungo vya video, malipo na Live (toleo jipya)
- **Kasi:** seva inabana (gzip) ukurasa na orodha za video, na app inafunguka papo hapo kutoka kwenye simu (service worker) huku ikijisasisha nyuma ya pazia. **Toleo jipya linaonekana mara ya pili unapofungua app.** Vitu vizito (orodha kubwa ya video, Firebase) vinasubiri video ya kwanza ianze kucheza.
- **Kiungo cha kila video:** `https://DOMAIN/v/<id>`. Unakipata ukibonyeza Share, au More > Copy link, na baada ya kupakia video. Kiungo kinafungua video hiyo moja kwa moja, na WhatsApp/Facebook huonyesha jina na picha yake.
- **Malipo:** yameandikwa "Coming soon". Ukiyafungua baadaye weka `paymentsOpen: true` kwenye `config.js`.
- **Live:** "Live stream" (chat na wageni jukwaani) na "Broadcast" (upande mmoja: kutuma matangazo, watazamaji hawawezi kukutumia ujumbe, idadi yao inaonekana).
- Faili za siri za mradi (`server.py`, `.env`, `data/`, n.k.) sasa zimefichwa kwenye seva.

## AI Studio (Record, Editor, Send to Shorts)
- **Kinachofanya kazi sasa, bila mtoa huduma wa AI:** kurekodi kwa kamera (1080p/720p, Beauty, Filter, Timer, Flash, picha), Video Editor (kukata, effects, subtitles, muziki), Add Effects, Compress, na **Send to Shorts**. Video zote zinahifadhiwa kwenye simu (My files). Kuhifadhi video iliyohaririwa kunarekodi upya kwa wakati halisi, kwa hiyo video ya sekunde 30 inachukua takriban sekunde 30.
- **Zana zinazohitaji mtoa huduma wa AI** (AI Script, Image, Video, Voice, Music, Auto Captions, Remove BG): **hakuna aliyeunganishwa bado.** Zinaonyesha gharama na hali "off" hadi uweke anwani ya mtoa huduma kwenye Railway > Variables:
  `FLOW_AI_SCRIPT_URL`, `FLOW_AI_IMAGE_URL`, `FLOW_AI_VIDEO_URL`, `FLOW_AI_VOICE_URL`, `FLOW_AI_MUSIC_URL`, `FLOW_AI_CAPTIONS_URL`, `FLOW_AI_REMOVEBG_URL`.
  Seva inatuma `POST` ya JSON `{ "tool": "...", "prompt": "...", "video_url": "..." }` pamoja na kichwa `x-api-key`, na inakubali jibu lolote la JSON lenye kiungo cha faili (`url`, `video_url`, `image_url`, `audio_url`...) na/au maandishi (`text`, `script`, `transcript`...). Watoa huduma wanaojibu baadaye (asynchronous, `job_id`) bado hawaungwi mkono.
- **Gharama:** `FLOW_AI_COST_<TOOL>` (mfano `FLOW_AI_COST_VIDEO=30`). Chaguo-msingi: Script 1, Image 3, Video 20, Voice 2, Music 5, Captions 2, Remove BG 3.
- **Ulinzi wa bili yako:** `RATE_AI` (kwa dakika, 6), `AI_DAILY_MAX` (kwa siku kwa kila mtumiaji, 20), `AI_TIMEOUT` (sekunde, 120).
- **Credits ni za kuonyesha tu kwenye simu** hadi akaunti na malipo viwe tayari (mtu anaweza kuzibadilisha). Kinachokulinda kweli ni ukomo wa kila siku wa seva.
