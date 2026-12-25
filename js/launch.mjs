// These identifiers refer to existing synthetic patients in SMART Health IT R4.
// Two IDs keep the sandbox patient selection step; neither login nor consent
// is skipped. No patient data is created, changed or downloaded at launch.
export const DEMO_PATIENT_IDS = Object.freeze([
  "bfa92124-f8a9-4bc3-92ff-fcc768685b5e", // Elvira Pacheco
  "8318d9af-a7fc-4955-ac57-07b69f2e886f"  // Francine Veum
]);
export const SMART_SCOPE = "launch/patient openid fhirUser patient/Patient.read patient/AllergyIntolerance.read patient/Condition.read patient/MedicationRequest.read patient/Immunization.read patient/Observation.read";
export function smartLaunchOptions() {
  // Simulator array: type, patient IDs, provider, encounter, skip login,
  // skip authorization, simulated EHR, other settings, public client, PKCE auto.
  return [3, DEMO_PATIENT_IDS.join(","), "", "AUTO", 0, 0, 0, "", "", "", "", "", "", "", 0, 1, ""];
}
export function sandboxIssuer() {
  return "https://launch.smarthealthit.org/v/r4/sim/" +
    btoa(JSON.stringify(smartLaunchOptions())).replace(/=+$/g, "").replace(/\+/g, "-").replace(/\//g, "_") + "/fhir";
}
export function authorizationSettings() {
  return {clientId:"my_web_app", scope:SMART_SCOPE, redirectUri:"index.html", iss:sandboxIssuer()};
}

const copy = {
  en: {
    edition:"HL7 Edition", title:"Connect an external health record",
    intro:"Choose a fictional patient on the test health system, then authorize MamaSure to read her available health information.",
    sourceTitle:"Test health system",sourceDetail:"The test system handles sign-in and permission. MamaSure does not ask for your password.",
    examples:"Suggested test patients: Elvira Pacheco or Francine Veum. Both have recorded pregnancy history.",
    demo:"Fictional records only. Do not enter real credentials or health information.",
    go:"Continue to the test health system",back:"Back to MamaSure",loading:"Opening the test health system…",
    failed:"Could not start sign-in",library:"The SMART client library is unavailable. Check the connection and try again.",error:"Unable to start authorization. Check the connection and try again.",
    externalSource:"External launch system"
  },
  fr: {
    edition:"Édition HL7",title:"Connecter un dossier médical externe",
    intro:"Choisissez une patiente fictive sur le système de santé de test, puis autorisez MamaSure à consulter ses informations de santé disponibles.",
    sourceTitle:"Système de santé de test",sourceDetail:"La connexion et l’autorisation se font sur le système de test. MamaSure ne vous demande pas votre mot de passe.",
    examples:"Patientes de test proposées : Elvira Pacheco ou Francine Veum. Leurs dossiers comportent des antécédents de grossesse.",
    demo:"Dossiers fictifs uniquement. Ne saisissez pas de vrais identifiants ni de données de santé réelles.",
    go:"Continuer vers le système de test",back:"Retour à MamaSure",loading:"Ouverture du système de test…",
    failed:"Impossible de démarrer la connexion",library:"La bibliothèque SMART est indisponible. Vérifiez votre connexion et réessayez.",error:"Impossible de démarrer l’autorisation. Vérifiez votre connexion et réessayez.",
    externalSource:"Système de lancement externe"
  }
};

if (typeof document !== "undefined") {
  const $=id=>document.getElementById(id);
  let lang="en";
  try { if(sessionStorage.getItem("mamasure-language")==="fr")lang="fr"; } catch {}
  const t=copy[lang];
  document.documentElement.lang=lang;
  document.title=t.title+" | MamaSure";
  const externalIss=new URLSearchParams(location.search).has("iss");
  for(const [id,key] of Object.entries({
    "launch-edition":"edition","launch-title":"title","launch-intro":"intro","launch-source-title":"sourceTitle",
    "launch-source-detail":"sourceDetail","launch-examples":"examples","launch-demo":"demo","launch-continue":"go","launch-back":"back"
  })) $(id).textContent=t[key];
  if(externalIss){
    $("launch-examples").hidden=true;
    $("launch-source-name").textContent=t.externalSource;
  }
  function reportError(message){
    $("launch-title").textContent=t.failed;
    $("launch-status").textContent="";
    $("error").textContent=message;
    $("error").hidden=false;
    $("launch-continue").disabled=false;
  }
  $("launch-continue").addEventListener("click",async()=>{
    $("error").hidden=true;
    $("error").textContent="";
    $("launch-title").textContent=t.title;
    $("launch-continue").disabled=true;
    $("launch-status").textContent=t.loading;
    // The fhir-client handles OAuth and external issuer query parameters.
    // Credentials and authorization page belong to the external server.
    if(!globalThis.FHIR?.oauth2?.authorize)return reportError(t.library);
    try{await FHIR.oauth2.authorize(authorizationSettings());}
    catch {reportError(t.error);}
  });
}
