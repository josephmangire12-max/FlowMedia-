// Config used INSIDE the APK. serverUrl is your Railway server (see deploy/DEPLOY.md).
// No videos-API key here: the server holds it.
window.FLOW_CONFIG = {
  serverUrl: "https://web-production-57afa3b4.up.railway.app",
  proxyOnly: true,
  firebase: {
    // Firebase web config. These values are meant to be public: protection comes from the security rules
    // in /firebase and from restricting the API key to your domains (see firebase/FIREBASE_SETUP.md).
    apiKey: "AIzaSyCAvvJNv4jZWbSD_rjmPXrFKh2Qxcl30A4",
    authDomain: "project-93be748e-5db2-4856-ac5.firebaseapp.com",
    projectId: "project-93be748e-5db2-4856-ac5",
    storageBucket: "project-93be748e-5db2-4856-ac5.firebasestorage.app",
    messagingSenderId: "1037898544372",
    appId: "1:1037898544372:web:c3619b86277bdb141e5aa1",
    measurementId: "G-XXF9DK0B13"
  },
  // AdMob (works only inside the Android/iOS app). Android ids below are YOUR AdMob ids (publisher 4250951725384981).
  // testing:true shows clearly labelled "Test Ad" ads (safe to click). Set testing:false only when you release the app.
  admob: {
    enabled: true,
    testing: true,
    androidAppId: "ca-app-pub-4250951725384981~7894642048",
    androidInterstitial: "ca-app-pub-4250951725384981/8824580338",
    iosAppId: "ca-app-pub-3940256099942544~1458002511",
    iosInterstitial: "ca-app-pub-3940256099942544/4411468910",
    shortEvery: 10,        // Shorts: an ad after every 10 videos (before the 11th, 21st ...)
    videoStart: true,      // normal videos: an ad before the video starts
    videoEnd: true,        // normal videos: an ad when the video ends
    minGapSec: 0,          // minimum seconds between two ads (0 = exactly as above; 20-30 avoids back-to-back ads)
    maxWaitSec: 45         // safety: never wait longer than this for an ad to close
  },

  scope: "public",              // "public" = all public videos
  firstLimit: 24,               // first request is small so videos appear fast
  fetchLimit: 500,              // then as many as possible load quietly in the background

  // The API library is shown IN FULL while the app is small. Only after the community has
  // `startReducingAfter` videos+shorts does each extra community video hide `reducePerCommunityVideo`
  // library videos (never fewer than `minApiVideos`).
  maxApiVideos: 1000,
  startReducingAfter: 200,
  reducePerCommunityVideo: 2,
  minApiVideos: 20
};
