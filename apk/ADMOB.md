# Matangazo ya AdMob (ZyvoPlay APK)

## Yanaonekana wapi
| Mahali | Lini |
|---|---|
| **Shorts** | tangazo la skrini nzima baada ya kila video **10** (kabla ya ya 11, ya 21, ...) |
| **Video za kawaida** | tangazo **kabla video haijaanza** na tangazo **video ikimalizika** (kabla ya kuhamia ya kufuata) |

Tangazo likishindwa kupakia au kuonyeshwa, video **inaendelea bila kuzuiwa**. Hakuna tangazo linaloweza kugandisha app zaidi ya `maxWaitSec` (sekunde 45).

## MUHIMU: AdMob ni ya app, si ya wavuti
Google Mobile Ads SDK ipo kwa Android/iOS pekee. Kwa hiyo matangazo yanafanya kazi **ndani ya APK** (Capacitor + `@capacitor-community/admob`). Toleo la Railway/kivinjari **halionyeshi matangazo**. Kwa wavuti Google ina bidhaa tofauti (AdSense / Ad Manager), siyo AdMob.

## Hatua
1. Fungua akaunti kwenye https://admob.google.com → **Apps → Add app** (Android) → nakili **App ID** (`ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY`).
2. **Ad units → Add ad unit → Interstitial** → nakili **Ad unit ID** (`ca-app-pub-XXXXXXXXXXXXXXXX/ZZZZZZZZZZ`).
3. Weka kwenye `apk/config.apk.js` (kipengele `admob`): `androidAppId`, `androidInterstitial` (na `iosAppId`, `iosInterstitial` ukijenga iPhone).
4. Jenga APK: `sh apk/make_apk.sh` (inasakinisha plugin, inaweka App ID kwenye AndroidManifest na `minSdkVersion 23` kupitia `add_permissions.py`).
5. Faili linaweza sasa ID zako halisi na `testing: false`: **matangazo ni ya kweli**. **Usibofye matangazo yako mwenyewe**, Google inaweza kufunga akaunti. Ukitaka kujaribu kwa usalama, weka `testing: true` kwa muda.
6. Akaunti au app mpya ya AdMob ("Requires review") inaweza kuonyesha matangazo machache au kutoonyesha kabisa hadi app ikaguliwe na iwe kwenye Play Store.

## Mipangilio (`admob` ndani ya config.apk.js)
| Chaguo | Maana |
|---|---|
| `enabled` | washa/zima matangazo yote |
| `testing` | ID za jaribio (true) au za kweli (false) |
| `shortEvery` | Shorts: tangazo kila video ngapi (10); `0` = hakuna |
| `videoStart` / `videoEnd` | tangazo kabla / baada ya video za kawaida |
| `minGapSec` | sekunde za chini kati ya matangazo mawili. `0` = kama ulivyoomba (mwisho wa video moja na mwanzo wa inayofuata vyote vinaonyesha tangazo). **Napendekeza 20-30** ili watu wasione matangazo mawili mfululizo |
| `maxWaitSec` | kikomo cha usalama cha kusubiri tangazo lifungwe |

## Sheria na mambo ya kuangalia (ni jukumu lako kabla ya kutoa)
- **Mara nyingi mno = hatari.** Tangazo mwanzo na mwisho wa kila video linaweza kuwafukuza watumiaji, na AdMob inaweza kupunguza mapato au kuonya kwa matangazo yanayoingilia sana. Anza na `minGapSec: 20`.
- **Ridhaa (GDPR/UMP):** watumiaji wa Ulaya/Uingereza wanahitaji fomu ya ridhaa. Plugin inaisaidia (`requestConsentInfo` / `showConsentForm`), lakini **sijaiunganisha**. Inahitajika ukisambaza huko.
- Google Play: jaza **Ads declaration** na **Data safety** (advertising ID). Ruhusa ya `AD_ID` tayari imewekwa.
- Weka faili la `app-ads.txt` kwenye tovuti ya msanidi programu uliyoandika kwenye Play Store (AdMob inalihitaji kuthibitisha mapato).
- Video za watoto: ukilenga watoto kuna kanuni maalum (`tagForChildDirectedTreatment`); sijaweka.

## Mapungufu ya kweli
- Sijaweza kujaribu kwenye simu halisi wala kujenga APK hapa. Majaribio yangu yanatumia plugin ya kuigiza, na script ya Android ilijaribiwa kwenye mradi bandia.
- Majina ya matukio (`interstitialAdDismissed`, ...) yanatoka kwenye maelezo ya plugin. Kama jina lingekuwa tofauti, app inamaliza kusubiri kwa kurudi kwenye app au baada ya `maxWaitSec`. Toleo la plugin lazima lilingane na toleo la Capacitor (kama `npm` inalalamika, tumia toleo linaloendana).
