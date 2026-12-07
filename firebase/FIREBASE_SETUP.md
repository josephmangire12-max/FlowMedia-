# Kuunganisha FlowMedia na Firebase

Project yako: `project-93be748e-5db2-4856-ac5` (config tayari iko kwenye `config.js`).

> **Muhimu / ukweli:** msimbo huu nimeukagua kwa majaribio ya kuigwa (hifadhidata ya mfano kwenye kompyuta), **si dhidi ya Firebase halisi**
> (sina mtandao hapa). Sheria za usalama (`firestore.rules`) pia sijaziendesha kwenye *emulator*. Kwa hiyo fanya majaribio ya hatua ya 8
> kabla ya kuwaruhusu watu halisi. Ukipata hitilafu, nakili ujumbe unaoonekana kwenye app (Sync problem …) au kwenye console ya kivinjari.

## Firebase config si siri, lakini inahitaji ulinzi
Maadili ya `apiKey`, `projectId` n.k. yanaonekana kwa kila mtu anayefungua app. Hiyo ni kawaida. Ulinzi halisi ni:
1. **Sheria za usalama** (hatua ya 4) — bila hizo, mtu yeyote anaweza kusoma/kuandika data yako.
2. **Kuzuia API key kwa domain zako** (hatua ya 6).
3. (Baadaye) **App Check** ili app yako tu iweze kuita Firebase.

## Hatua

### 1. Authentication
Firebase Console → **Build → Authentication → Get started → Sign-in method**
- Washa **Email/Password**.
- Washa **Google** (weka support email) — hiari.
- **Settings → Authorized domains:** `localhost` ipo; ongeza domain yako ya mtandaoni.

### 2. Firestore Database
**Build → Firestore Database → Create database → Production mode** → chagua eneo karibu na watumiaji wako
(*huwezi kulibadilisha baadaye*).

### 3. Storage (picha, video, nyimbo)
**Build → Storage → Get started.** Kwa miradi mipya, Storage inaweza kuhitaji kupandisha mradi kuwa **Blaze** (lipa kadri unavyotumia;
kuna kiasi cha bure kila mwezi). Bila Storage, posts za maandishi zinafanya kazi lakini picha/video hazipakiwi.

### 4. Pakia sheria za usalama
Njia A (Console): Firestore → *Rules* → bandika yaliyomo ya `firebase/firestore.rules` → *Publish*. Storage → *Rules* → bandika `storage.rules`.
Pia Firestore → *Indexes* → *Add index* kwa `posts`: `pa` (Ascending) + `ts` (Descending).

Njia B (CLI, rahisi zaidi):
```bash
npm install -g firebase-tools
firebase login
cd firebase
firebase deploy --only firestore:rules,firestore:indexes,storage
```
(`.firebaserc` tayari inaelekeza kwa project yako.)

### 5. Washa app
Config ipo kwenye `config.js` (`firebase: {...}`). Anzisha seva (`./start.sh`) na ufungue `http://localhost:8000`.
Utaona skrini ya **kuingia / kuunda akaunti**. "Use offline demo" inaruhusu kutumia bila Firebase (data ya kifaa tu).

### 6. Zuia API key
Google Cloud Console → **APIs & Services → Credentials** → *Browser key* (Firebase) → **Application restrictions: HTTP referrers**:
`http://localhost:8000/*`, `https://DOMAIN-YAKO/*`. Kwa APK, referrer haitumiki; tegemea sheria + App Check.

### 7. Kitu gani kinahifadhiwa wapi

| Taarifa | Mahali |
|---|---|
| Akaunti, jina la mtumiaji (la kipekee), bio, picha ya wasifu | Auth + `users/`, `usernames/` |
| Posts (maandishi, picha, video, matangazo, bidhaa), likes, maoni | `posts/` + Storage |
| Shorts (effect, wimbo, jalada, kategoria, likes) | `shorts/`; **faili la video liko kwenye API ya video** (`fid` = namba ya faili) |
| Video za Creator Studio (kategoria, premium) | `videos/`; faili liko kwenye API ya video |
| Mapendeleo ya mtu (kategoria alizochagua + alichojifunza mfumo) | `users/{id}/prefs/main` (siri, mtu mwenyewe tu) |
| Follow / followers | `users/{id}/following`, `followers` |
| Ujumbe binafsi (1:1) | `dms/{id}/messages` |
| Akaunti za umma (wanachama 3+, majukumu, chat, posts, msimbo wa mwaliko) | `accounts/`, `invites/` |
| Live zinazoendelea (kwa orodha na taarifa kwa wafuasi) | `lives/` (video yenyewe inapita seva ya Live/WebRTC) |
| **Haihifadhiwi Firebase (kifaa tu):** wallet, malipo, zawadi, coins, downloads, mipango ya Creator, takwimu | localStorage |

Wallet/zawadi/malipo ni ya kuigwa **kwa makusudi**: pesa halisi lazima zithibitishwe na seva (Cloud Functions + mtoa huduma wa malipo kama M-Pesa/Stripe),
kwa sababu mtumiaji anaweza kubadilisha chochote kilicho kwenye kifaa chake.

### 8. Jaribio (dakika 10)
1. Unda akaunti **Alice** kwenye kivinjari kimoja na **Bob** kwenye kivinjari kingine (au dirisha la *incognito*).
2. Alice achapishe post → Bob aione bila kurudia ukurasa.
3. Bob aweke like na maoni → Alice aone.
4. Bob amfollow Alice, kisha wabadilishane ujumbe binafsi.
5. Alice aunde akaunti ya umma akiwaongeza Bob na mtu wa tatu (lazima wawe watumiaji halisi), kisha waogee kwenye chat.
6. Pakia picha ndogo kwenye post ili ujue Storage inafanya kazi.
Firebase Console → Firestore → *Data* itaonyesha rekodi zote.

## Gharama na ufanisi
- Kila mtumiaji anasikiliza (real-time) posts 80, shorts 40, video 40, akaunti 60 za hivi karibuni. Hii ni rahisi kuanza, lakini
  watumiaji wakiwa wengi, gharama ya *reads* itapanda. Baadaye weka *pagination* au punguza idadi.
- Spark (bure) ina kikomo cha kila siku cha reads/writes. Fuatilia Usage kwenye Console.

## Matatizo ya kawaida
| Ujumbe / dalili | Suluhisho |
|---|---|
| `blocked by security rules` / `permission-denied` | Sheria hazijapakiwa (hatua 4), au kitendo hakiruhusiwi na sheria |
| `This web address is not authorized` | Ongeza domain kwenye Authorized domains |
| `This sign-in method is not enabled` | Washa Email/Password (hatua 1) |
| Picha/video hazipakiwi | Storage haijawashwa / inahitaji Blaze; ukubwa > 200 MB |
| Console inaonyesha *"The query requires an index"* | Bonyeza kiungo hicho kuunda index, au pakia `firestore.indexes.json` |
| Akaunti ya umma: "Every member must be a registered FlowMedia user" | Wanachama lazima wawe watumiaji waliojisajili; ongeza kwa jina lao halisi |
| Ujumbe binafsi "is not a FlowMedia user" | Jina halipo; tumia username kamili |
| Skrini ya demo inaonekana sekunde moja kabla ya kuingia | Kawaida; data ya demo inabadilishwa na ya akaunti yako |
