// Production config. NO API key here: set FLOW_API_KEY in deploy/.env instead.
window.FLOW_CONFIG = {
  apiBase: "https://safi-space-manager.lovable.app/api/public/v1/videos",
  apiKey: "",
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
  scope: "public",
  firstLimit: 12,
  fetchLimit: 60,
  maxApiVideos: 40,
  reducePerCommunityVideo: 2,
  minApiVideos: 5
};
