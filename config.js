// FlowMedia configuration (safe to commit: contains NO secrets).
// The videos-API key goes in .env (FLOW_API_KEY=...), never here. Copy .env.example to .env.
window.FLOW_CONFIG = {
  apiBase: "https://safi-space-manager.lovable.app/api/public/v1/videos",
  apiKey: "",                   // leave empty; server.py reads FLOW_API_KEY from .env / environment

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

  scope: "public",              // "public" = all public videos
  firstLimit: 24,               // first request is small so videos appear fast
  timeoutMs: 30000,             // direct (no server.py) request timeout per attempt
  fetchLimit: 500,              // then as many as possible load quietly in the background

  // The API library is shown IN FULL while the app is small. Only after the community has
  // `startReducingAfter` videos+shorts does each extra community video hide `reducePerCommunityVideo`
  // library videos (never fewer than `minApiVideos`).
  maxApiVideos: 1000,
  startReducingAfter: 200,
  reducePerCommunityVideo: 2,
  minApiVideos: 20
};
