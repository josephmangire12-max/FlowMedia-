# Matangazo kupitia AppMint (mjenzi wa APK kutoka URL)

ZyvoPlay inatambua yenyewe daraja la `window.AppMintAds`. Kwa hiyo sheria za matangazo ni zilezile:
- **Shorts:** tangazo baada ya kila video 10 (kabla ya ya 11, ya 21, ...).
- **Video za kawaida:** tangazo kabla video haijaanza na tangazo video ikimalizika.

## Mipangilio ndani ya AppMint (Features > Earn money)
1. **AdMob Ads** washa. Weka **AdMob App ID** na **Publisher ID** (`pub-` + namba ya publisher, ile iliyo kabla ya `~` kwenye App ID).
2. Washa **Full Screen Ad**, chagua **Interstitial**, weka **Ad unit ID** ya Interstitial.
3. **Banner Ad**: acha imezimwa (hatuihitaji).
4. **ADS CONTROL: chagua "Developer-controlled"**. Hii ni muhimu: kwenye "Automatic" app yenyewe ndiyo inayoamua lini tangazo lionekane, na ZyvoPlay haitaweza kuweka sheria zake.
5. **Who is your app for:** "Not aimed at children". **Highest ad rating:** "As set in my AdMob account".
6. **Website URL** ya app: domain yako ya Railway.
7. Hatua ya **Permissions**: washa kamera, maikrofoni na faili/media (kwa Live na kupakia video).

## Kwanza tumia ID za jaribio za Google
AppMint haina swichi ya "test mode". Kwa hiyo kwa build ya kwanza tumia ID za jaribio za Google (ni salama kubofya):
- App ID: `ca-app-pub-3940256099942544~3347511713`
- Interstitial: `ca-app-pub-3940256099942544/1033173712`

Ukihakikisha matangazo yanaonekana kwa sheria zako, jenga tena ukiwa na ID zako halisi. **Usibofye matangazo yako halisi mwenyewe.**

## app-ads.txt
Faili liko kwenye mradi (`app-ads.txt`) na seva inalitoa kwenye `https://DOMAIN-YAKO/app-ads.txt` baada ya redeploy:
`google.com, pub-4250951725384981, DIRECT, f08c47fec0942fa0`

## Kurekebisha (hiari)
Kwenye `config.js` unaweza kuongeza `admob: { minGapSec: 20 }` (sekunde za chini kati ya matangazo mawili, ili yasifuatane mfululizo) au `admob: { enabled: false }` kuzima matangazo.

## Mapungufu
Nimeunganisha kwa kutumia maelezo ya umma ya AppMint (`AppMintAds.load/show/isReady`) na kupima kwa daraja la kuigiza. Sijajaribu kwenye APK halisi iliyojengwa na AppMint. Daraja linaweza kuonekana sekunde chache baada ya ukurasa kufunguka: ZyvoPlay inajaribu kulitafuta kwa sekunde 10 za kwanza.
