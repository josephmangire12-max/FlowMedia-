# Kupeleka FlowMedia mtandaoni (HTTPS + TURN)

> Unataka njia rahisi bila kusimamia seva? Tumia **Railway** (`../RAILWAY.md`). Mwongozo huu ni wa seva yako mwenyewe (VPS) yenye TURN.

Lengo: watu wote, popote (data za simu, Wi-Fi tofauti), waweze kutumia app na kuona live za wengine.

**Muda:** dakika 30–60. **Gharama ya takriban:** VPS ndogo ~ $5–7/mwezi + domain ~ $10–15/mwaka.
**Haijajaribiwa:** faili hizi nimeziandika na kuzikagua kwa makini, lakini sijaweza kuziendesha
(sina Docker wala mtandao hapa). Ukikwama kwenye hatua yoyote, nakili ujumbe wa kosa nitakusaidia.

## 1. Unachohitaji
- VPS (Ubuntu 22.04 au 24.04) yenye IP ya umma. Watoa huduma: Hetzner, DigitalOcean, Contabo, Vultr.
- Domain (mfano `flow.jinalako.com`). Weka **A record** inayoelekeza kwa IP ya VPS. Subiri dakika chache hadi kumi.
- Ufunguo wako wa API ya video (bora ubadilishe ule uliouweka kwenye gumzo, kwa sababu umeonekana).

## 2. Andaa seva
```bash
ssh root@IP_YA_SERVA
curl -fsSL https://get.docker.com | sh
# firewall: SSH, HTTPS, na TURN
ufw allow 22/tcp && ufw allow 80/tcp && ufw allow 443/tcp
ufw allow 3478/tcp && ufw allow 3478/udp
ufw allow 49152:49252/udp
ufw --force enable
```
Kama mtoa huduma ana firewall yake (Security Group), fungua bandari hizo hizo hapo pia.

## 3. Pakia folda ya `flowmedia`
Kutoka kompyuta yako:
```bash
scp -r flowmedia root@IP_YA_SERVA:/opt/
```

## 4. Weka siri
```bash
cd /opt/flowmedia/deploy
cp .env.example .env
nano .env
```
Jaza: `DOMAIN`, `PUBLIC_IP`, `TURN_SECRET` (tengeneza kwa `openssl rand -hex 24`) na `FLOW_API_KEY`.

## 5. Anzisha
```bash
docker compose up -d --build
docker compose logs -f        # Ctrl+C kutoka; tafuta makosa ukiyaona
```
Caddy itapata cheti cha HTTPS yenyewe (inahitaji DNS iwe imefika na bandari 80/443 wazi).

## 6. Kagua
Kwenye kivinjari au `curl`:
- `https://DOMAIN/healthz` → `{"ok": true}`
- `https://DOMAIN/live/ice` → lazima iorodheshe `turn:DOMAIN:3478` pamoja na `username` na `credential`
- `https://DOMAIN/api/videos?limit=3` → orodha ya video (au kosa lenye sababu)
- Fungua `https://DOMAIN` kwenye simu, nenda Home → Live.

**Jaribio muhimu la TURN:** mwenyeji aanze live kwa Wi-Fi, mtazamaji aangalie kwa data ya simu (4G).
Hapo ndipo TURN inahitajika. Ikishindwa, angalia bandari za UDP 3478 na 49152–49252, na `PUBLIC_IP`.

## 6b. Firebase: ongeza domain yako
Firebase Console → Authentication → Settings → **Authorized domains** → ongeza `DOMAIN` yako, vinginevyo kuingia (sign in) kutakataa.
Pia Google Cloud Console → Credentials → ufunguo wa kivinjari → *HTTP referrers*: ongeza `https://DOMAIN/*`.

## 7. APK
Fuata `apk/BUILD_APK.md`. APK itaelekezwa kwa `https://DOMAIN` na itaitumia seva hii hii.

## Vikomo (ukweli muhimu)
- **Idadi ya watazamaji kwa live moja:** video inasafiri moja kwa moja kutoka simu/kompyuta ya mwenyeji kwenda
  kwa *kila* mtazamaji (mesh). Kila mtazamaji anatumia upload ya mwenyeji (~1–2 Mbps). Tarajia **5–10 watazamaji**.
  Ili kuwa na mamia au maelfu unahitaji SFU (mfano LiveKit) au HLS. Nikiombwa, naweza kubadilisha mfumo huo baadaye.
- **TURN inakula bandwidth ya VPS:** watu walio nyuma ya NAT kali hupitishiwa video kupitia seva yako.
- **Seva moja, kumbukumbu ya ndani:** ujumbe wa live na vyumba havihifadhiwi; seva ikizimwa live zinaisha.
- **Data zimehifadhiwa kwenye Firebase (si kwenye seva hii):** akaunti, posts, shorts, video za Creator, likes, maoni,
  follow, ujumbe binafsi, akaunti za umma na taarifa za live zinahifadhiwa kwenye Firestore/Storage ya Firebase
  (angalia `firebase/FIREBASE_SETUP.md`). Seva hii inabeba video za API, mawasiliano ya Live na siri za TURN tu.
  **Bado ni za kifaa kimoja (haziko Firebase):** wallet, malipo, zawadi, coins, downloads na mipango ya Creator.
- **Malipo ni ya kuigwa.** Malipo halisi (M-Pesa, kadi) yanahitaji mtoa huduma wa malipo na backend.
- **Usalama:** ufunguo wa API upo kwenye seva pekee. Kikomo cha maombi kimewekwa kwa kila IP.
  Usiweke `.env` kwenye GitHub. Sasisha seva mara kwa mara (`apt update && apt upgrade`).

## Matatizo ya kawaida
| Dalili | Uwezekano |
|---|---|
| Cheti cha HTTPS hakipatikani | DNS haijafika, au bandari 80/443 imefungwa. `docker compose logs caddy` |
| Live inafanya kazi Wi-Fi moja tu | TURN haifiki: bandari za UDP, `PUBLIC_IP`, `TURN_SECRET` tofauti |
| `/live/ice` haionyeshi turn | `TURN_SECRET` au `DOMAIN` haijawekwa kwenye `.env` |
| `HTTP 429` | Kikomo cha maombi; ongeza `RATE_API`/`RATE_SEND` kwenye environment ya `app` |
| Video za API hazipakiwi | `docker compose logs app` inaonyesha sababu halisi |
