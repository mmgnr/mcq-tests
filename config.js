/* ==================================================================
   Krishna Public School International – Online Test Portal
   SITE SETTINGS  (the only file you need to edit by hand)
   ------------------------------------------------------------------
   1. Paste your Firebase web-app config into "firebase" below.
      (Firebase console → Project settings → Your apps → Web app → Config)
   2. Optionally fill in the school contact details shown in the footer.
   See FIREBASE-SETUP.md for the full step-by-step guide.
================================================================== */
window.PORTAL_CONFIG = {
  school: {
    name: "Krishna Public School International",
    portalName: "Online Test Portal",
    shortName: "KPSI",
    tagline: "Practice. Assess. Excel.",
    // Shown in the footer only when filled in
    address: "",
    phone: "",
    email: "",
    website: ""
  },

  // ↓↓↓ PASTE YOUR FIREBASE CONFIG HERE ↓↓↓
  firebase: {
    apiKey: "AIzaSyCF1JQ5nMgwhUO45gDz3p8vW331h0-Qi_E",
    authDomain: "test-portal-679c7.firebaseapp.com",
    projectId: "test-portal-679c7",
    storageBucket: "test-portal-679c7.firebasestorage.app",
    messagingSenderId: "959036089056",
    appId: "1:959036089056:web:f41ff5d052114ec4c8e685"
  },

  // Students created by the admin log in with a short Login ID (e.g. "10a-23").
  // Behind the scenes Firebase needs an e-mail address, so the Login ID is
  // turned into  <loginId>@<studentEmailDomain>. No e-mail is ever sent there.
  // Do not change this after you have created student accounts.
  studentEmailDomain: "students.kpsi.example.com",

  // Default lists (the admin can change them later in Admin → Settings)
  classes: ["VI", "VII", "VIII", "IX", "X", "XI", "XII"],
  subjects: ["English", "Hindi", "Sanskrit", "Mathematics", "Science", "Social Science",
    "Artificial Intelligence", "Information Technology", "Computer Applications",
    "Physics", "Chemistry", "Biology", "Computer Science", "Informatics Practices",
    "Accountancy", "Business Studies", "Economics", "Physical Education", "General Knowledge"]
};
