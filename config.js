/* ------------------------------------------------------------------
   Online MCQ Portal - settings
   Change values here only if you know what you are doing.
------------------------------------------------------------------- */
window.PORTAL_CONFIG = {
  siteName: "Online MCQ Portal",

  // Your GitHub repository (used by the Admin page)
  github: { owner: "mmgnr", repo: "mcq-tests", branch: "main" },

  // Classes shown in the dropdown
  classes: ["IX", "X", "XI", "XII"],

  // Where student results are sent for the teacher.
  // Leave empty ("") until the result-saving step is set up.
  resultsEndpoint: ""
};
