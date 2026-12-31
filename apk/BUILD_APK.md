# Kutengeneza APK ya ZyvoPlay (Capacitor)

APK hii ni "kifuko" (WebView) kinachoendesha app yetu ya wavuti, na kuiunganisha na **seva yako ya mtandaoni**
(`deploy/DEPLOY.md`). Seva ikiwa haipo, APK haitaona video za API wala live za wengine.

**Haijajaribiwa:** sijaweza kujenga APK hapa (sina Android SDK wala mtandao). Hatua ni za kawaida za Capacitor;
ukipata kosa, nitumie ujumbe wake.

## Unachohitaji kwenye kompyuta yako
- Node.js 18+ (nodejs.org)
- Java JDK 17
- Android Studio (inaleta Android SDK). Fungua mara moja na ukubali leseni.

## Hatua
1. Fungua `apk/config.apk.js`, badilisha `https://YOUR-DOMAIN` kuwa anwani ya seva yako (lazima ianze na `https://`).
2. Kwenye terminal:
   ```bash
   cd flowmedia/apk
   ./make_apk.sh          # Windows: tumia Git Bash/WSL, au fanya hatua kwa mkono hapa chini
   ```
3. APK itakuwa: `apk/android/app/build/outputs/apk/debug/app-debug.apk`. Ihamishie simu na usakinishe
   (ruhusu "install unknown apps").

### Kwa mkono (kama script haifanyi kazi)
```bash
cd flowmedia/apk
mkdir www && cp ../index.html www/ && cp config.apk.js www/config.js
npm init -y && npm i @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
python3 add_permissions.py          # kamera + maikrofoni
npx cap open android                # inafungua Android Studio -> Build > Build APK(s)
```

## APK ya kutoa kwa watu (release)
Debug APK ni ya majaribio. Kwa kusambaza: Android Studio → *Build > Generate Signed Bundle / APK*,
tengeneza *keystore* (hifadhi faili na nenosiri mahali salama; ukilipoteza huwezi kusasisha app).
Kwa Google Play unahitaji akaunti ya developer ($25 mara moja) na AAB badala ya APK.

## Mambo ya kujua
- **Kamera/maikrofoni:** simu itaomba ruhusa mara ya kwanza ukianza live. Kwa sababu app inatumia `https`, kamera inaruhusiwa.
- **Data za pamoja:** posts, shorts, ujumbe n.k. zinahifadhiwa kwenye Firebase (`firebase/FIREBASE_SETUP.md`), kwa hiyo watu
  wenye APK wanaonana. Wallet na malipo bado ni ya kuigwa kwenye kila kifaa.
- **Kuingia kwa Google:** dirisha la Google (popup) halifanyi kazi ndani ya WebView ya APK. Tumia **email na password**
  ndani ya APK. Kuingia kwa Google kunahitaji plugin ya native (haijajumuishwa).
- **Kusasisha app:** badilisha `index.html`, kisha rudia `npx cap sync android` na ujenge APK mpya.
- **iPhone:** inahitaji Mac na Xcode (`npx cap add ios`). Haijafunikwa hapa.
- **Haki za nyimbo na maudhui:** kama utaweka app kwenye duka, hakikisha una haki za muziki na video zinazotumika.

## Bila kompyuta: jenga kwenye GitHub (Actions)
1. Weka mradi kwenye GitHub (repo **private**).
2. Fungua **Actions > Build APK > Run workflow** kisha **Run** (domain ya Railway tayari iko kwenye `apk/config.apk.js`, acha kisanduku tupu).
3. Ikimaliza, fungua mbio hizo na upakue **ZyvoPlay-debug-apk** chini ya **Artifacts** (ni zip yenye `app-debug.apk`).
Haijajaribiwa na mwandishi: mbio za kwanza zinaweza kuhitaji marekebisho madogo.
