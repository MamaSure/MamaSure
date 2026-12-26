import { SECTIONS, loadSummary, formatName, formatAge, describe, formatDisplayDate } from "./record.mjs";
import { demoSummary } from "./demo.mjs";
import { RECORD_GROUPS, recordGroups, recordedPregnancy, shareGroups, matchesShareSearch } from "./maternal.mjs";
import { makeSecondBundle, importSecondBundle, listReviewable, reviewOptions, createReview } from "./reconcile.mjs";
import { buildDocument, listShareItems, verifyDocument } from "./document.mjs";
import { createSharedLink, revokeSharedLink, COURSE_API, COURSE_VIEWER } from "./shl.mjs";
import { HOSTED_SHL_ORIGIN } from "./hosting.mjs";
import { drawQR } from "./qr.mjs";
import { makeDocumentPdf, downloadPdfBytes, printDocumentFallback, documentFilename } from "./pdf-export.mjs";

const strings = {
  en: {
    brandEdition:"HL7 Edition",homeRecord:"Review your record",homeRecordDetail:"See pregnancy follow-up, conditions, medications, allergies and dated results.",homeReview:"Compare sources",homeReviewDetail:"Keep originals and add your own dated clarification.",homeShare:"Share what matters",homeShareDetail:"Review your IPS or selected information before creating a link and QR code.",
    tabRecord:"Record",tabRecordHint:"Clinical information",tabSources:"Sources & review",tabSharing:"Share & history",sessionNote:"Clarifications and link history are kept for this session only.",sourceCountOne:"1 source",sourceCountTwo:"2 sources",clarifications:"clarifications",linksInSession:"links created",noLinks:"No links created",workspaceLabel:"Health record workspace",ipsTitle:"International Patient Summary",ipsDetail:"A structured summary of the available record, with its sources and clarifications.",targetTitle:"Selected information",targetDetail:"Choose individual clinical items for a specific recipient.",selectedItems:"clinical items selected",searchCategory:"Search in this category",noShareResults:"No matching items.",noShareItems:"No selectable items available.",categorySelected:"selected",exitWarning:"Created links may still be accessible. Leaving clears your ability to manage them from this session. Revoke protected links in Share & history first if needed. Leave anyway?",exitBusy:"Link creation is in progress. Leaving may lose access to its management. Leave anyway?",recipientQR:"SMART Health Link QR code",brandHome:"MamaSure home",patientContext:"Patient context",
    skip:"Skip to content", banner:"Demonstration only · Use fictional patient data. Not for clinical care.",
    welcomeTitle:"Your maternal health record, wherever care takes you.", welcomeText:"View your health information, see where it comes from and share what you need with ease.",
    signIn:"Connect an external health record", sample:"Explore a sample record", sampleNote:"Connect to a test record from another system, or explore the sample without signing in.",
    recordPreview:"Your health information", overview:"Your identity and maternal context", clinical:"Health conditions, allergies and prescribed medications", measurements:"Vaccinations and dated results", sources:"Source, dates and recorded status", healthCheck:"Technical information",
    recordTitle:"My health record", recordSubtitle:"Review the information available in your current source.", exit:"Exit record", identityLabel:"Patient identity", maternal:"Maternal context", maternalLimit:"Maternal status is not inferred automatically from age or gender.",
    available:"Available information", sharing:"Health record sharing", sharingStatus:"Prepare a fictional FHIR document and review its content before sharing.", share:"Share health information", sourceNote:"Original source data are preserved. Missing information does not establish that a condition is absent.",
    footer:"SMART on FHIR R4 demonstration", smartSource:"SMART Health IT sandbox", demoSource:"Fictional local sample",demoBadge:"Local sample", fictionalPregnancy:"Pregnancy follow-up (fictional example)", maternalUnknown:"Not established from this source",
    gender:"FHIR sex/gender", birthDate:"Date of birth", age:"Age", years:"years", unknown:"Not recorded", unnamed:"Name not recorded", medicationUnknown:"Medication name not available", date:"Recorded clinical date", status:"Recorded status", source:"Source",
    problems:"Health conditions", allergies:"Allergies", medications:"Medications", immunizations:"Vaccinations", results:"Results and measurements",pregnancyOverview:"Pregnancy overview",pregnancyHistory:"Pregnancy history",prenatalFollowup:"Prenatal follow-up",backOverview:"Back to overview",categoryPrompt:"Choose a category to see its details.",statusAt:"Recorded on",qrUnavailable:"QR code could not be displayed. Copy or open the link instead.",localHint:"This local link works on this computer only. Use the course demo mode for a phone test.",
    partial:"Some source information is unavailable.", empty:"No items returned by this source.", unavailable:"Request failed. Information is unavailable, not confirmed absent.", missingValue:"Value not available",
    total:"items from the current source", failed:"sections unavailable", loading:"Connecting to your health record…", authError:"Could not open your test health record. Try connecting again.", libraryError:"The test connection is unavailable. You can still explore the sample record.",
    male:"Male", female:"Female", other:"Other", "unknown-gender":"Unknown", records:"items",
    prescriptionNote:"A prescription does not confirm actual medication use.",
    secondTitle:"Add a second source",secondIntro:"Download a fictional FHIR collection linked to this demo patient, then import it for comparison. No data is sent.",
    downloadSource:"Download fictional FHIR file",importSource:"Import fictional FHIR file",secondSource:"Source 2 · Imported fictional file",importDate:"Imported at",
    importSuccess:"Fictional source imported; originals are preserved.",importError:"Import rejected. Use the fictional collection for this patient.",importLocked:"A second source is already imported. Exit and reopen to start another session.",
    reviewTitle:"Clarify a discrepancy",reviewNote:"Choose related entries manually. A clarification does not change the original source or confirm a diagnosis.",firstChoice:"Source 1 (optional comparison)",secondChoice:"Source 2 (item to review)",answerLabel:"Your clarification",noteLabel:"Optional note (fictional only)",saveReview:"Save clarification",historyTitle:"Clarification history (this session)",historyNote:"Original entries remain unchanged. A request for professional review is recorded locally, not sent.",
    choose:"Select an item",none:"No comparison",current:"I currently take it",past:"I took it in the past",contested:"I do not recognize this",unknownAnswer:"I do not know",professional:"To verify with a health professional",reviewSaved:"Clarification saved.",reviewError:"Select related entries and an allowed answer.",noHistory:"No clarifications yet.",reviewVersion:"Review version",patientReport:"Patient-reported clarification",verify:"Professional review requested (not sent)",sourceOne:"Source 1",sourceTwo:"Source 2",demoFile:"Fictional FHIR file",
    documentLanguage:"Document language",identityError:"Export blocked: patient identity does not match the current record. Prepare the document again.",shareIps:"Share my International Patient Summary",targetNote:"Open a category and choose the items you want to share. Patient identity is included; unselected clinical items are excluded.",includeReviews:"Include the latest eligible patient clarifications",previewAction:"Prepare preview",technicalJson:"Technical details (FHIR JSON)",downloadPdf:"Download PDF",downloadDocument:"Download FHIR JSON",pdfWorking:"Preparing PDF…",pdfFailed:"Unable to create the PDF. You can still download the FHIR JSON.",pdfPrint:"Choose Save as PDF in the print dialog to preserve all characters.",cancelPreview:"Close preview",qrPending:"QR link creation is not yet available. Download is local only.",shareError:"Choose at least one item or retry preparing the document.",previewReady:"Preview ready. Inspect the content before downloading.",previewReviewHint:"Open each section to review its contents. Approximate values are marked ≈; exact source values remain available.",jumpToLink:"Go to link settings",exactValues:"Show exact values and dates",previewRows:"entries and notes",shareSource:"Source",
    shlTitle:"Create a SMART Health Link and QR code",localMode:"Protected local demonstration (run node server.mjs)",courseMode:"Course public demo server (no verified access controls)",expiry:"Expires in",passcode:"Passcode (at least 6 characters)",courseWarning:"Public server: passcode, enforced expiration and revocation have not been verified. Anyone with the link may access the fictional document.",consentShare:"I have reviewed this exact document and confirm that all data are fictional.",createShl:"Create link and QR code",linkLabel:"Sensitive viewer link (contains the key)",copyLink:"Copy viewer link",openReceiver:"Open recipient view",linkHistory:"Links created in this session",historyWarning:"Revoke protected links before leaving if needed. Revocation stops future retrieval, not copies already received. Local links are lost when the server stops; management access is lost when this session closes.",shlWorking:"Encrypting and uploading the approved document…",shlReady:"Link created. Keep the link private; send the passcode separately.",courseReady:"Course link created. No enforced access controls have been verified.",shlError:"Link creation failed. For protected local mode, run node server.mjs and open 127.0.0.1:8000. Public demo network may be unavailable.",passcodeError:"Enter a fictional passcode of at least 6 characters.",linkCopied:"Viewer link copied.",copyManual:"Link selected. Copy it manually.",revoke:"Revoke link",revoked:"Revoked",expired:"Expired",activeLink:"Active until",courseHistory:"Course link; access controls unverified",revokeFailed:"Revocation failed. Try again while this session is open.",localReady:"Protected local link. Enter the passcode separately in the recipient view.",revocationDone:"Link revoked."
  },
  fr: {
    brandEdition:"Édition HL7",homeRecord:"Consultez votre dossier",homeRecordDetail:"Retrouvez votre suivi de grossesse, vos antécédents, médicaments, allergies et résultats datés.",homeReview:"Comparez vos sources",homeReviewDetail:"Conservez les originaux et ajoutez vos propres clarifications datées.",homeShare:"Partagez les informations utiles",homeShareDetail:"Vérifiez votre IPS ou votre sélection avant de créer un lien et un QR code.",
    tabRecord:"Dossier",tabRecordHint:"Informations cliniques",tabSources:"Sources et vérification",tabSharing:"Partage et historique",sessionNote:"Les clarifications et l’historique des liens sont conservés pendant cette session uniquement.",sourceCountOne:"1 source",sourceCountTwo:"2 sources",clarifications:"clarifications",linksInSession:"liens créés",noLinks:"Aucun lien créé",workspaceLabel:"Espace dossier de santé",ipsTitle:"Résumé international de santé (IPS)",ipsDetail:"Un résumé structuré du dossier, avec ses sources et précisions.",targetTitle:"Informations sélectionnées",targetDetail:"Choisissez les éléments cliniques utiles à un destinataire précis.",selectedItems:"éléments cliniques sélectionnés",searchCategory:"Rechercher dans cette rubrique",noShareResults:"Aucun résultat correspondant.",noShareItems:"Aucun élément disponible à sélectionner.",categorySelected:"sélectionné(s)",exitWarning:"Les liens créés peuvent rester accessibles. En quittant, vous perdez leur gestion depuis cette session. Révoquez d’abord les liens protégés dans Partage et historique si nécessaire. Quitter quand même ?",exitBusy:"Un lien est en cours de création. Quitter peut faire perdre sa gestion. Quitter quand même ?",recipientQR:"QR code du SMART Health Link",brandHome:"Accueil MamaSure",patientContext:"Contexte de la patiente",
    skip:"Aller au contenu", banner:"Démonstration uniquement · Données fictives exclusivement. Ne pas utiliser pour les soins.",
    welcomeTitle:"Votre dossier de santé maternelle, où que vous soyez.", welcomeText:"Consultez vos informations de santé, retrouvez leur provenance et partagez celles dont vous avez besoin, en toute simplicité.",
    signIn:"Connecter un dossier médical externe", sample:"Explorer un dossier de démonstration", sampleNote:"Connectez un dossier de test provenant d’un autre système, ou explorez le dossier fictif sans connexion.",
    recordPreview:"Vos informations de santé", overview:"Votre identité et votre contexte maternel", clinical:"Pathologies, allergies et médicaments prescrits", measurements:"Vaccinations et résultats datés", sources:"Sources, dates et statuts enregistrés", healthCheck:"Informations techniques",
    recordTitle:"Mon dossier de santé", recordSubtitle:"Consultez les informations de votre dossier.", exit:"Quitter le dossier", identityLabel:"Identité de la patiente", maternal:"Contexte maternel", maternalLimit:"Seul le statut de grossesse enregistré est affiché ; il n’est pas estimé à partir de l’identité.",
    available:"Informations disponibles", sharing:"Partage du dossier de santé", sharingStatus:"Préparez un document FHIR fictif et examinez son contenu avant le partage.", share:"Partager les informations de santé", sourceNote:"Les libellés de démonstration sont traduits ; les données originales restent intactes. Une information manquante ne signifie pas qu’un problème est absent.",
    footer:"Démonstration SMART on FHIR R4", smartSource:"Serveur de test SMART Health IT", demoSource:"Dossier fictif local",demoBadge:"Dossier local", fictionalPregnancy:"Suivi de grossesse", maternalUnknown:"Statut non établi à partir de cette source",
    gender:"Sexe/genre FHIR", birthDate:"Date de naissance", age:"Âge", years:"ans", unknown:"Non renseigné", unnamed:"Nom non renseigné", medicationUnknown:"Nom du médicament indisponible", date:"Date clinique enregistrée", status:"Statut enregistré", source:"Source",
    problems:"Pathologies", allergies:"Allergies", medications:"Médicaments", immunizations:"Vaccinations", results:"Résultats et mesures",pregnancyOverview:"Grossesse actuelle",pregnancyHistory:"Antécédents obstétricaux",prenatalFollowup:"Suivi prénatal",backOverview:"Retour à la vue d’ensemble",categoryPrompt:"Choisissez une rubrique pour consulter son contenu.",statusAt:"Enregistré le",qrUnavailable:"Le QR code n’a pas pu être affiché. Copiez ou ouvrez le lien.",localHint:"Ce lien local fonctionne uniquement sur cet ordinateur. Utilisez le mode de démonstration de la formation pour un test par téléphone.",
    partial:"Certaines informations de la source sont indisponibles.", empty:"Aucun élément retourné par cette source.", unavailable:"Échec de récupération. Information indisponible, absence non confirmée.", missingValue:"Valeur indisponible",
    total:"éléments de la source actuelle", failed:"sections indisponibles", loading:"Connexion à votre dossier médical…", authError:"Impossible d’ouvrir votre dossier de démonstration. Réessayez de vous connecter.", libraryError:"La connexion de démonstration est indisponible. Vous pouvez toujours explorer le dossier fictif.",
    male:"Masculin", female:"Féminin", other:"Autre", "unknown-gender":"Inconnu", records:"éléments",
    prescriptionNote:"Une prescription ne confirme pas la prise réelle du médicament.",
    secondTitle:"Ajouter une deuxième source",secondIntro:"Téléchargez un Bundle FHIR fictif associé à cette patiente de démonstration, puis importez-le pour comparaison. Aucune donnée n’est envoyée.",
    downloadSource:"Télécharger le fichier FHIR fictif",importSource:"Importer le fichier FHIR fictif",secondSource:"Source 2 · Fichier fictif importé",importDate:"Importé le",
    importSuccess:"Source fictive importée ; les originaux sont conservés.",importError:"Import refusé. Utilisez le fichier fictif associé à cette patiente.",importLocked:"Une deuxième source est déjà importée. Quittez puis rouvrez le dossier pour une nouvelle session.",
    reviewTitle:"Clarifier une discordance",reviewNote:"Sélectionnez manuellement les éléments concernés. Une clarification ne modifie pas la source originale et ne confirme pas un diagnostic.",firstChoice:"Source 1 (comparaison facultative)",secondChoice:"Source 2 (élément à revoir)",answerLabel:"Votre clarification",noteLabel:"Note facultative (fictive uniquement)",saveReview:"Enregistrer la clarification",historyTitle:"Historique des précisions (cette session)",historyNote:"Les éléments originaux restent inchangés. Une demande de vérification professionnelle est enregistrée localement, pas transmise.",
    choose:"Sélectionner un élément",none:"Pas de comparaison",current:"Je le prends actuellement",past:"Je l’ai pris par le passé",contested:"Je ne reconnais pas cette information",unknownAnswer:"Je ne sais pas",professional:"À vérifier avec un professionnel de santé",reviewSaved:"Clarification enregistrée.",reviewError:"Sélectionnez des éléments associés et une réponse autorisée.",noHistory:"Aucune clarification pour le moment.",reviewVersion:"Version de revue",patientReport:"Clarification déclarée par la patiente",verify:"Vérification professionnelle demandée (non transmise)",sourceOne:"Source 1",sourceTwo:"Source 2",demoFile:"Fichier FHIR fictif",
    documentLanguage:"Langue du document",identityError:"Export bloqué : l’identité de la patiente ne correspond pas au dossier actuel. Préparez de nouveau le document.",shareIps:"Partager mon résumé international de santé (IPS)",targetNote:"Ouvrez une rubrique et choisissez les informations à partager. L’identité de la patiente est incluse ; les éléments cliniques non sélectionnés sont exclus.",includeReviews:"Inclure les dernières clarifications admissibles de la patiente",previewAction:"Préparer l’aperçu",technicalJson:"Détails techniques (JSON FHIR)",downloadPdf:"Télécharger le PDF",downloadDocument:"Télécharger le JSON FHIR",pdfWorking:"Préparation du PDF…",pdfFailed:"Impossible de créer le PDF. Vous pouvez toujours télécharger le JSON FHIR.",pdfPrint:"Choisissez Enregistrer au format PDF dans la fenêtre d’impression pour conserver tous les caractères.",cancelPreview:"Fermer l’aperçu",qrPending:"La création du lien QR n’est pas encore disponible. Le téléchargement est local uniquement.",shareError:"Sélectionnez au moins un élément ou préparez de nouveau le document.",previewReady:"Aperçu prêt. Vérifiez le contenu avant de télécharger.",previewReviewHint:"Ouvrez chaque rubrique pour vérifier son contenu. Le signe ≈ indique une valeur arrondie ; les valeurs exactes restent disponibles.",jumpToLink:"Accéder aux paramètres du lien",exactValues:"Afficher les valeurs et dates exactes",previewRows:"éléments et notes",shareSource:"Source",
    shlTitle:"Créer un SMART Health Link et un QR code",localMode:"Démonstration locale protégée (lancer node server.mjs)",courseMode:"Serveur public de la formation (contrôles d’accès non vérifiés)",expiry:"Expire dans",passcode:"Code d’accès (au moins 6 caractères)",courseWarning:"Serveur public : code d’accès, expiration imposée et révocation non vérifiés. Toute personne possédant le lien pourrait accéder au document fictif.",consentShare:"J’ai vérifié le document ci-dessus et je confirme que toutes les données sont fictives.",createShl:"Créer le lien et le QR code",linkLabel:"Lien confidentiel (contient la clé de déchiffrement)",copyLink:"Copier le lien",openReceiver:"Ouvrir le dossier en tant que destinataire",linkHistory:"Liens créés pendant cette session",historyWarning:"Révoquez les liens protégés avant de quitter si nécessaire. La révocation bloque les récupérations futures, pas les copies déjà reçues. Les liens locaux disparaissent à l’arrêt du serveur ; les droits de gestion disparaissent à la fermeture de la session.",shlWorking:"Chiffrement et hébergement du document approuvé…",shlReady:"Lien créé. Gardez-le privé ; transmettez le code séparément.",courseReady:"Lien de formation créé. Aucun contrôle d’accès imposé n’a été vérifié.",shlError:"Échec de création. Pour le mode local protégé, lancez node server.mjs et ouvrez 127.0.0.1:8000. Le serveur public peut être indisponible.",passcodeError:"Saisissez un code d’accès fictif d’au moins 6 caractères.",linkCopied:"Lien copié.",copyManual:"Copie automatique indisponible. Le lien est sélectionné : appuyez sur Ctrl+C.",revoke:"Révoquer le lien",revoked:"Révoqué",expired:"Expiré",activeLink:"Actif jusqu’au",courseHistory:"Lien de formation ; contrôles non vérifiés",revokeFailed:"Échec de la révocation. Réessayez pendant cette session.",localReady:"Lien local protégé. Saisissez le code d’accès sur la page du destinataire.",revocationDone:"Lien révoqué."
  }
};
let lang = "en";
try{if(sessionStorage.getItem("mamasure-language")==="fr")lang="fr";}catch{}
let current = null;
let authMessage = "";
let authError = "";
let requestGeneration = 0;
let secondary = null, reviews = [], importMessage = "", reviewMessage = "";
let documentLang=lang, sharingMode=null, selectedShare=new Set(), preparedDocument=null, shareMessage="";
let shareCategoryState=new Map();
let linkHistory=[], shlResult=null, shlMessage="", shlBusy=false, shlPreview=null, sessionSequence=0;
let activeView="record", activeCategory=null;
const answerText = a => t(a === "unknown" ? "unknownAnswer" : a);

const $ = id => document.getElementById(id);
const isLocalSite = ["localhost","127.0.0.1","[::1]"].includes(location.hostname);
const hostedOrigin=HOSTED_SHL_ORIGIN;
const protectedSharingAvailable=isLocalSite||Boolean(hostedOrigin);
const hostedCopy={
 en:{localMode:"Protected sharing (MamaSure demo server)",localHint:"The recipient can open this protected link on another device. Share the passcode separately.",localReady:"Protected link. Enter the passcode separately in the recipient view.",shlError:"Link creation failed. The MamaSure demonstration server may be unavailable. Try again.",historyWarning:"Revoke protected links before leaving if needed. Revocation stops future retrieval, not copies already received. Links expire or are lost when the server restarts; management access is lost when the session closes."},
 fr:{localMode:"Partage protégé (serveur de démonstration MamaSure)",localHint:"Le destinataire peut ouvrir ce lien protégé sur un autre appareil. Transmettez le code d’accès séparément.",localReady:"Lien protégé. Saisissez le code d’accès sur la page du destinataire.",shlError:"Échec de création. Le serveur de démonstration MamaSure pourrait être indisponible. Réessayez.",historyWarning:"Révoquez les liens protégés avant de quitter si nécessaire. La révocation bloque les récupérations futures, pas les copies déjà reçues. Les liens expirent ou disparaissent au redémarrage du serveur ; les droits de gestion disparaissent à la fermeture de la session."}
};
const t = key => (!isLocalSite&&hostedOrigin?hostedCopy[lang][key]:undefined)??strings[lang][key]??key;
if(!protectedSharingAvailable){
  $("shl-local").checked=false;
  $("shl-course").checked=true;
  $("shl-local-option").hidden=true;
}
const itemCount = count => count+" "+(count===1?(lang==="en"?"item":"élément"):t("records"));
const el = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
};

// One accessible workspace; these views only control presentation, never the
// clinical record, reconciliation logic, or already prepared FHIR document.
const viewNames=["record","sources","sharing"];
const narrowWorkspace=matchMedia("(max-width: 850px)");
function updateWorkspaceOrientation(){
  $("workspace-tabs").setAttribute("aria-orientation",narrowWorkspace.matches?"horizontal":"vertical");
}
function setWorkspaceView(name,{focus=false,scroll=false}={}){
  if(!viewNames.includes(name))return;
  activeView=name;
  for(const key of viewNames){
    const selected=key===name,tab=$("tab-"+key);
    tab.setAttribute("aria-selected",String(selected));
    tab.tabIndex=selected?0:-1;
    $("view-"+key).hidden=!selected;
  }
  if(focus)$("tab-"+name).focus({preventScroll:true});
  if(scroll)$("workspace-tabs").scrollIntoView({block:"start",behavior:"instant"});
}
for(const key of viewNames)$("tab-"+key).addEventListener("click",()=>setWorkspaceView(key,{focus:true,scroll:true}));
$("workspace-tabs").addEventListener("keydown",event=>{
  if(!event.target.matches('[role="tab"]'))return;
  const index=viewNames.indexOf(activeView);
  let next=-1;
  if(event.key==="ArrowRight"||event.key==="ArrowDown")next=(index+1)%viewNames.length;
  else if(event.key==="ArrowLeft"||event.key==="ArrowUp")next=(index+viewNames.length-1)%viewNames.length;
  else if(event.key==="Home")next=0;
  else if(event.key==="End")next=viewNames.length-1;
  if(next!==-1){event.preventDefault();setWorkspaceView(viewNames[next],{focus:true});}
});
function updateWorkspaceCounts(){
  $("sources-nav-info").textContent=t(secondary?"sourceCountTwo":"sourceCountOne")+(reviews.length?" · "+reviews.length+" "+t("clarifications"):"");
  $("sharing-nav-info").textContent=linkHistory.length?linkHistory.length+" "+t("linksInSession"):t("noLinks");
}
updateWorkspaceOrientation();
narrowWorkspace.addEventListener("change",updateWorkspaceOrientation);

function updateLanguage() {
  document.documentElement.lang = lang;
  document.title=lang==="fr"?"MamaSure | Dossier de santé maternelle":"MamaSure | Maternal Health Record";
  for (const node of document.querySelectorAll("[data-i18n]")) node.textContent = t(node.dataset.i18n);
  $("language").textContent = lang === "en" ? "FR" : "EN";
  $("language").setAttribute("aria-label",lang === "en" ? "Afficher en français" : "Display in English");
  $("section-links").setAttribute("aria-label",lang === "en" ? "Record sections" : "Sections du dossier");
  $("workspace-tabs").setAttribute("aria-label",t("workspaceLabel"));
  $("brand-home").setAttribute("aria-label",t("brandHome"));
  $("patient-context").setAttribute("aria-label",t("patientContext"));
  $("shl-qr").setAttribute("aria-label",t("recipientQR"));
  $("auth-status").textContent = authMessage ? t(authMessage) : "";
  $("error").hidden = !authError;
  $("error").textContent = authError ? t(authError) : "";
  if (current) { renderRecord(); renderReconciliation(); renderSharing(); updateWorkspaceCounts(); setWorkspaceView(activeView); }
}

function renderRecord() {
  $("signed-out").hidden = true;
  $("record").hidden = false;
  const source = t(current.source === "smart" ? "smartSource" : "demoSource");
  $("source-badge").textContent = current.source==="demo"?t("demoBadge"):source;
  const patient = current.patient;
  $("identity").textContent = formatName(patient) || t("unnamed");
  const age = formatAge(patient.birthDate);
  const gender = patient.gender === "unknown" ? t("unknown-gender") : patient.gender ? t(patient.gender) : t("unknown");
  $("demographics").replaceChildren();
  for (const [label,value] of [["gender",gender],["birthDate",formatDisplayDate(patient.birthDate,lang) || t("unknown")],["age",age == null ? t("unknown") : age+" "+t("years")]]) {
    const group = el("div");
    group.append(el("dt",t(label)), el("dd",value));
    $("demographics").append(group);
  }
  const pregnancy=recordedPregnancy(current);
  $("maternal-context").textContent=pregnancy
    ? describe(pregnancy,t,{lang,source:current.source,readable:true}).name+" · "+t("statusAt")+" "+formatDisplayDate(pregnancy.effectiveDateTime,lang)
    : t("maternalUnknown");
  const sections=$("record-sections"),nav=$("section-links"),groups=recordGroups(current);
  sections.replaceChildren();nav.replaceChildren();
  const total=Object.values(current.sections).reduce((n,x)=>n+x.items.length,0);
  const failed=Object.values(current.sections).filter(x=>x.state==="error").length;
  $("record-status").textContent=total+" "+t("total")+(failed?" · "+failed+" "+t("failed"):"");
  $("primary-source-name").textContent=source;
  $("source-one-items").textContent=itemCount(total)+(failed?" · "+failed+" "+t("failed"):"");
  $("category-back").hidden=!activeCategory;
  $("category-instruction").hidden=Boolean(activeCategory);
  nav.hidden=Boolean(activeCategory);
  if(!activeCategory){
    for(const key of RECORD_GROUPS){
      const result=groups[key],button=el("button",null,"record-tile");
      button.type="button";button.id="category-"+key;
      button.append(el("strong",t(key)),el("span",result.state==="error"?t("unavailable"):itemCount(result.items.length)+(result.state==="partial"?" · "+t("partial"):"")));
      button.addEventListener("click",()=>{activeCategory=key;renderRecord();$("category-heading").focus();});
      nav.append(button);
    }
    return;
  }
  const key=activeCategory,result=groups[key],card=el("section",null,"record-section");
  card.id="section-"+key;
  const head=el("div",null,"section-header"),title=el("h2",t(key));
  title.id="category-heading";title.tabIndex=-1;
  head.append(title);
  if(result.state!=="error")head.append(el("span",itemCount(result.items.length),"section-count"));
  card.append(head);
  if(key==="medications")card.append(el("p",t("prescriptionNote"),"small"));
  if(result.state==="partial")card.append(el("p",t("partial"),"error-message"));
  if(result.state==="error")card.append(el("p",t("unavailable"),"error-message"));
  else if(!result.items.length)card.append(el("p",t("empty"),"empty"));
  else{
    const list=el("ul",null,"resource-list");
    for(const item of result.items){
      const d=describe(item,t,{lang,source:current.source,readable:true}),li=el("li");
      const exact=describe(item,t,{lang,source:current.source});
      li.append(el("p",d.name,"resource-name"),el("p",t("source")+": "+source+" · "+t("date")+": "+(d.date||t("unknown"))+" · "+t("status")+": "+(d.status||t("unknown")),"resource-meta"));
      if(d.name!==exact.name){const details=el("details",null,"record-exact");details.append(el("summary",t("exactValues")),el("p",exact.name+" · "+(exact.date||t("unknown")),"small"));li.append(details);}
      list.append(li);
    }
    card.append(list);
  }
  sections.append(card);

}

$("category-back").addEventListener("click",()=>{
  const previous=activeCategory;activeCategory=null;renderRecord();
  $("category-"+previous)?.focus();
});
function option(value,label) {
  const node = el("option", label); node.value=value; return node;
}
function itemLabel(r,source=current?.source) {
  const d=describe(r,t,{lang,source});
  return d.name+" · "+(d.status||t("unknown"))+" · "+(formatDisplayDate(d.date,lang)||t("unknown"));
}
function buildChoices() {
  const s2=$("review-second"),old2=s2.value;
  s2.replaceChildren(option("",t("choose")));
  for (const {key,resource} of listReviewable(secondary)) s2.append(option(key,itemLabel(resource,"secondary")));
  if([...s2.options].some(o=>o.value===old2))s2.value=old2;
  const picked=listReviewable(secondary).find(x=>x.key===s2.value);
  const s1=$("review-first"),old1=s1.value;
  s1.replaceChildren(option("",t("none")));
  if(picked)for(const {key,resource} of listReviewable(current).filter(x=>x.resource.resourceType===picked.resource.resourceType))s1.append(option(key,itemLabel(resource)));
  if([...s1.options].some(o=>o.value===old1))s1.value=old1;
  const answer=$("review-answer"),oldAnswer=answer.value;
  answer.replaceChildren(option("",t("choose")));
  if(picked)for(const code of reviewOptions(picked.resource.resourceType))answer.append(option(code,answerText(code)));
  if([...answer.options].some(o=>o.value===oldAnswer))answer.value=oldAnswer;
  s1.disabled=!picked;answer.disabled=!picked;
  $("save-review").disabled=!picked;
  renderComparison();
}
function renderComparison(){
  const first=listReviewable(current).find(x=>x.key===$("review-first").value);
  const second=listReviewable(secondary).find(x=>x.key===$("review-second").value);
  $("comparison").hidden=!second;
  $("comparison-first").textContent=first?itemLabel(first.resource):t("none");
  $("comparison-second").textContent=second?itemLabel(second.resource,"secondary"):"";
}
function renderReconciliation(){
  updateWorkspaceCounts();
  $("import-status").textContent=importMessage?t(importMessage):"";
  $("second-source").hidden=!secondary;
  $("import-source").disabled=Boolean(secondary);
  $("download-source").disabled=Boolean(secondary);
  if(!secondary)return;
  $("source-import-date").textContent=t("importDate")+": "+formatDisplayDate(secondary.importedAt,lang);
  const root=$("second-items");root.replaceChildren();
  for(const {key} of SECTIONS){
    const items=secondary.sections[key].items;
    if(!items.length)continue;
    const section=el("section",null,"record-section");
    section.append(el("h3",t(key)));
    const ul=el("ul",null,"resource-list");
    for(const r of items){
      const d=describe(r,t,{lang,source:"secondary"}),li=el("li");
      li.append(el("p",d.name,"resource-name"),el("p",t("source")+": "+t("demoFile")+" · "+t("date")+": "+(formatDisplayDate(d.date,lang)||t("unknown"))+" · "+t("status")+": "+(d.status||t("unknown")),"resource-meta"));
      ul.append(li);
    }
    section.append(ul);root.append(section);
  }
  buildChoices();
  $("review-status").textContent=reviewMessage?t(reviewMessage):"";
  const list=$("review-history");list.replaceChildren();
  if(!reviews.length){list.append(el("li",t("noHistory")));return;}
  for(const event of [...reviews].reverse()){
    const li=el("li");
    li.append(el("strong",t("reviewVersion")+" "+event.version+" · "+t("patientReport")),
      el("p",formatDisplayDate(event.assertedAt,lang)+" · "+answerText(event.answer)));
    if(event.primary)li.append(el("p",t("sourceOne")+": "+itemLabel(event.primary.resource),"small"));
    li.append(el("p",t("sourceTwo")+": "+itemLabel(event.secondary.resource,"secondary"),"small"));
    if(event.note)li.append(el("p",event.note));
    if(event.professionalReviewRequested)li.append(el("p",t("verify"),"small"));
    list.append(li);
  }
}
$("download-source").addEventListener("click",()=>{
  if(!current||secondary)return;
  const blob=new Blob([JSON.stringify(makeSecondBundle(current),null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),a=el("a");a.href=url;a.download="MamaSure-fictional-source.json";
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
$("import-source").addEventListener("change",async event=>{
  const file=event.target.files?.[0], expected=current;
  if(!file||!expected)return;
  if(secondary){importMessage="importLocked";renderReconciliation();return;}
  try{
    if(file.size>1024*1024)throw Error("File too large");
    const data=JSON.parse(await file.text());
    const value=importSecondBundle(data,expected);
    // Validate displayability without inserting any untrusted markup.
    for(const section of Object.values(value.sections))for(const item of section.items)describe(item,t);
    if(current!==expected||secondary)return;
    secondary=value;importMessage="importSuccess";reviewMessage="";resetSharing();
  }catch{if(current!==expected||secondary)return;importMessage="importError";}
  renderReconciliation();renderSharing();
});
$("review-second").addEventListener("change",()=>{ $("review-first").value="";$("review-answer").value="";buildChoices(); });
$("review-first").addEventListener("change",renderComparison);
$("review-form").addEventListener("submit",event=>{
  event.preventDefault();if(!current||!secondary)return;
  try{
    reviews=createReview(reviews,current,secondary,{primary:$("review-first").value,secondary:$("review-second").value,answer:$("review-answer").value,note:$("review-note").value});
    reviewMessage="reviewSaved";$("review-note").value="";resetSharing();
  }catch{reviewMessage="reviewError";}
  renderReconciliation();renderSharing();
});

function renderSHL(){
 updateWorkspaceCounts();
 const local=$("shl-local").checked;
 $("local-controls").hidden=!local;$("local-mode-hint").hidden=!local;$("course-warning").hidden=local;
 $("create-shl").disabled=shlBusy||!preparedDocument||!$("shl-consent").checked;
 $("shl-local").disabled=shlBusy||!protectedSharingAvailable;$("shl-course").disabled=shlBusy;
 const copyFeedback=["linkCopied","copyManual"].includes(shlMessage);
 $("shl-status").textContent=shlBusy?t("shlWorking"):shlMessage&&!copyFeedback?t(shlMessage):"";
 $("copy-status").textContent=copyFeedback?t(shlMessage):"";
 const result=shlResult&&!shlResult.revoked&&(!shlResult.expires||shlResult.expires*1000>Date.now())?shlResult:null;
 $("shl-result").hidden=!result;
 if(result){
  $("shl-link").value=result.viewerUrl;$("open-shl").href=result.viewerUrl;
  $("shl-result-detail").textContent=t(result.mode!=="course"?"localReady":"courseReady")+(result.expires?" · "+new Date(result.expires*1000).toLocaleString(lang==="fr"?"fr-CA":"en-CA"):"");
  $("qr-error").textContent="";
  try{drawQR($("shl-qr"),result.viewerUrl);$("shl-qr").hidden=false;}catch{$("shl-qr").hidden=true;$("qr-error").textContent=t("qrUnavailable");}
 }else{$("shl-link").value="";$("open-shl").removeAttribute("href");$("shl-qr").width=0;}
 $("shl-history").hidden=!linkHistory.length;
 const list=$("link-history-list");list.replaceChildren();
 for(const row of [...linkHistory].reverse()){
   const li=el("li");
   li.append(el("strong",row.label+" · "+formatDisplayDate(row.createdAt,lang)));
   const expired=row.expires&&row.expires*1000<=Date.now();
   li.append(el("p",row.revoked?t("revoked"):expired?t("expired"):row.mode!=="course"?t("activeLink")+" "+formatDisplayDate(new Date(row.expires*1000).toISOString(),lang):t("courseHistory"),"small"));
   if(row.mode!=="course"&&!row.revoked&&!expired){
    const btn=el("button",t("revoke"),"button secondary");btn.type="button";
    btn.addEventListener("click",async()=>{btn.disabled=true;try{await revokeSharedLink(row);row.revoked=true;shlMessage="revocationDone";}catch{shlMessage="revokeFailed";}renderSHL();});li.append(btn);
   }
   list.append(li);
 }
}
$("shl-consent").addEventListener("change",renderSHL);
for(const id of ["shl-local","shl-course"])$(id).addEventListener("change",()=>{$("shl-consent").checked=false;shlResult=null;shlMessage="";renderSHL();});
$("create-shl").addEventListener("click",async()=>{
 if(!preparedDocument||!$("shl-consent").checked||shlBusy)return;
 const local=$("shl-local").checked,mode=local?(isLocalSite?"local":"hosted"):"course",passcode=local?$("shl-passcode").value:"";
 if(local&&passcode.length<6){shlMessage="passcodeError";renderSHL();return;}
 const snapshot=preparedDocument,sequence=sessionSequence;
 try{verifyDocument(snapshot.bundle,sharingMode,current.patient);documentFilename(snapshot.bundle,"json");}catch{shareMessage="identityError";preparedDocument=null;renderSharing();return;}
 const serialized=JSON.stringify(snapshot.bundle,null,2),label=sharingMode==="ips"?"MamaSure IPS demo":"MamaSure selected demo";
 shlBusy=true;shlResult=null;shlMessage="";renderSHL();
 try{
  if(local){
    const base=isLocalSite?location.origin:hostedOrigin;
    if(!base)throw Error("protectedUnavailable");
    const response=await fetch(base+"/api/shl/health",{cache:"no-store",credentials:"omit",redirect:"error"});
    if(!response.ok)throw Error("protectedUnavailable");
    const health=await response.json();
    if(health.mode!==(isLocalSite?"mamasure-local-demo":"mamasure-hosted-demo")||!health.passcode||!health.expires||!health.revoke)throw Error("protectedUnavailable");
  }
  const base=isLocalSite?location.origin:hostedOrigin;
  const result=await createSharedLink(serialized,{mode,api:local?base+"/api/shl":COURSE_API,viewer:local?new URL("./receiver.html?lang="+lang,location.href).href:COURSE_VIEWER,
    ttlSeconds:Number($("shl-ttl").value),passcode,confirmed:true,label});
  // Clear stale results; never present a link as belonging to a newer document.
  if(sequence!==sessionSequence){if(result.mode!=="course")try{await revokeSharedLink(result);}catch{}return;}
  const row={...result,label,createdAt:new Date().toISOString(),revoked:false};linkHistory.push(row);
  if(preparedDocument===snapshot){shlResult=row;shlMessage=local?"shlReady":"courseReady";$("shl-passcode").value="";$("shl-consent").checked=false;}
 }catch{if(sequence===sessionSequence&&preparedDocument===snapshot)shlMessage="shlError";}
 finally{shlBusy=false;renderSHL();}
});
$("copy-shl").addEventListener("click",async()=>{
 const result=shlResult;
 if(!result||result.revoked||result.expires&&result.expires*1000<=Date.now())return;
 let copied=false;
 try{await navigator.clipboard.writeText(result.viewerUrl);copied=true;}catch{}
 if(result!==shlResult)return;
 shlMessage=copied?"linkCopied":"copyManual";renderSHL();
 // Selection comes AFTER re-rendering, so Windows can copy the full link.
 if(!copied){$("shl-link").focus();$("shl-link").select();}
});

function resetSharing(){
 sharingMode=null;selectedShare.clear();shareCategoryState.clear();preparedDocument=null;shareMessage="";
 $("share-reviews").checked=false;
}
function renderSharing(rebuildChoices=true){
 $("document-lang").value=documentLang;
 $("share-selection").hidden=sharingMode!=="target";
 $("share-status").textContent=shareMessage?t(shareMessage):"";
 $("document-preview").hidden=!preparedDocument;
 if(preparedDocument!==shlPreview){$("pdf-status").textContent="";$("preview-technical").open=false;shlPreview=preparedDocument;shlResult=null;shlMessage="";$("shl-consent").checked=false;$("shl-passcode").value="";}
 renderSHL();
 const choices=$("share-items");
 if(rebuildChoices){
  // Capture actual open state even if a native toggle event is still queued.
  for(const [key,state] of shareCategoryState){
   const previous=choices.querySelector("#share-category-"+key);
   if(previous)state.open=previous.open;
  }
  choices.replaceChildren();
 }
 if(rebuildChoices&&current&&sharingMode==="target"){
   const groups=shareGroups(listShareItems(current,secondary));
   for(const key of RECORD_GROUPS){
    const rows=groups[key],state=shareCategoryState.get(key)||{open:false,query:""};
    shareCategoryState.set(key,state);
    const category=el("details",null,"share-category"+(["pregnancyOverview","pregnancyHistory","prenatalFollowup"].includes(key)?" share-maternal":""));
    category.id="share-category-"+key;category.open=state.open;
    category.addEventListener("toggle",()=>{state.open=category.open;});
    const title=el("summary"),count=el("span",null,"share-category-count");
    title.append(el("strong",t(key)),count);category.append(title);
    const body=el("div",null,"share-category-body");category.append(body);
    if(!rows.length){body.append(el("p",t("noShareItems"),"small"));choices.append(category);continue;}
    const field=el("label",null,"share-search"),search=el("input");
    search.type="search";search.placeholder=t("searchCategory");search.value=state.query;
    field.append(el("span",t("searchCategory")),search);body.append(field);
    const list=el("div",null,"share-category-list"),empty=el("p",t("noShareResults"),"small");
    const entries=[];
    for(const row of rows){
      const label=el("label",null,"share-check"),cb=el("input");cb.type="checkbox";cb.checked=selectedShare.has(row.key);
      cb.addEventListener("change",()=>{if(cb.checked)selectedShare.add(row.key);else selectedShare.delete(row.key);preparedDocument=null;shareMessage="";renderSharing(false);});
      const source=t(row.source==="smart"?"smartSource":row.source==="demo"?"demoSource":"demoFile");
      const description=itemLabel(row.resource,row.source);
      label.append(cb,el("span",description+" · "+source));list.append(label);
      entries.push({label,text:description+" "+source+" "+describe(row.resource,t,{lang,source:row.source}).date});
    }
    const filter=()=>{state.query=search.value;let visible=0;
     for(const entry of entries){entry.label.hidden=!matchesShareSearch(entry.text,state.query);if(!entry.label.hidden)visible++;}
     empty.hidden=visible!==0;
    };
    search.addEventListener("input",filter);body.append(list,empty);filter();choices.append(category);
   }
 }
 // Counts include selections hidden by a category or filter, and never change
 // which items are sent to buildDocument.
 for(const category of choices.querySelectorAll(".share-category")){
  const boxes=[...category.querySelectorAll('input[type="checkbox"]')],count=boxes.filter(box=>box.checked).length;
  category.querySelector(".share-category-count").textContent=itemCount(boxes.length)+(count?" · "+count+" "+t("categorySelected"):"");
 }
 $("prepare-target").disabled=!selectedShare.size;
 $("selection-count").textContent=selectedShare.size===1?(lang==="en"?"1 clinical item selected":"1 élément clinique sélectionné"):selectedShare.size+" "+t("selectedItems");
 const summary=$("preview-summary"),sections=$("preview-sections");
 summary.replaceChildren();sections.replaceChildren();$("preview-json").textContent="";
 if(!preparedDocument)return;
 $("preview-title").textContent=preparedDocument.preview.title;
 for(const line of preparedDocument.preview.displaySummary)summary.append(el("p",line,"small"));
 for(const section of preparedDocument.preview.sections){
   const box=el("details",null,"preview-card preview-category");
   const title=el("summary");title.append(el("strong",section.title),el("span",section.lines.length+" "+t("previewRows"),"preview-count"));box.append(title);
   const list=el("ul");
   for(const line of section.displayLines)list.append(el("li",line));
   box.append(list);
   if(section.displayLines.some((line,i)=>line!==section.lines[i])){
     const exact=el("details",null,"record-exact preview-exact"),raw=el("ul");
     for(const line of section.lines)raw.append(el("li",line));
     exact.append(el("summary",t("exactValues")),raw);box.append(exact);
   }
   sections.append(box);
 }
 $("preview-json").textContent=JSON.stringify(preparedDocument.bundle,null,2);
}
function prepare(mode){
 if(!current)return;
 sharingMode=mode;preparedDocument=null;
 try{preparedDocument=buildDocument(current,secondary,reviews,{mode,selected:[...selectedShare],includeReviews:mode==="ips"||$("share-reviews").checked,lang:documentLang});shareMessage="previewReady";}
 catch(e){shareMessage=e.message==="patientMismatch"?"identityError":"shareError";}
 renderSharing();
 if(preparedDocument){$("preview-title").focus({preventScroll:true});$("preview-title").scrollIntoView({behavior:"instant",block:"start"});}
}
$("document-lang").addEventListener("change",()=>{documentLang=$("document-lang").value;
 if(preparedDocument&&sharingMode)prepare(sharingMode);else{shareMessage="";renderSharing();}});
$("share-ips").addEventListener("click",()=>{resetSharing();prepare("ips");});
$("share-target").addEventListener("click",()=>{resetSharing();sharingMode="target";renderSharing();});
$("share-reviews").addEventListener("change",()=>{preparedDocument=null;shareMessage="";renderSharing();});
$("prepare-target").addEventListener("click",()=>prepare("target"));
$("jump-to-link").addEventListener("click",()=>{if(!preparedDocument)return;$("shl-heading").focus({preventScroll:true});$("shl-heading").scrollIntoView({block:"start",behavior:"instant"});});
$("cancel-preview").addEventListener("click",()=>{preparedDocument=null;shareMessage="";renderSharing();});
$("download-pdf").addEventListener("click",async()=>{
 if(!preparedDocument||!current)return;
 const snapshot=preparedDocument;
 let filename;try{verifyDocument(snapshot.bundle,sharingMode,current.patient);filename=documentFilename(snapshot.bundle,"pdf");}catch{preparedDocument=null;shareMessage="identityError";renderSharing();return;}
 $("download-pdf").disabled=true;$("pdf-status").textContent=t("pdfWorking");
 try{const bytes=await makeDocumentPdf(snapshot.bundle);if(preparedDocument!==snapshot||!current)return;verifyDocument(snapshot.bundle,sharingMode,current.patient);downloadPdfBytes(bytes,filename);$("pdf-status").textContent="";}
 catch(e){
   if(preparedDocument!==snapshot)return;
   if(e.code==="pdfFont"){try{$("pdf-status").textContent=t("pdfPrint");printDocumentFallback(snapshot.bundle);}catch{$("pdf-status").textContent=t("pdfFailed");}}
   else $("pdf-status").textContent=t("pdfFailed");
 }finally{$("download-pdf").disabled=false;}
});
$("download-document").addEventListener("click",()=>{
 if(!preparedDocument||!current)return;
 let filename;try{verifyDocument(preparedDocument.bundle,sharingMode,current.patient);filename=documentFilename(preparedDocument.bundle,"json");}catch{preparedDocument=null;shareMessage="identityError";renderSharing();return;}
 const data=JSON.stringify(preparedDocument.bundle,null,2),blob=new Blob([data],{type:"application/fhir+json"});
 const url=URL.createObjectURL(blob),a=el("a");a.href=url;a.download=filename;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
});

function showRecord(data) {
  ++sessionSequence;linkHistory=[];documentLang=lang;resetSharing();
  secondary=null;reviews=[];importMessage="";reviewMessage="";
  $("import-source").value="";$("review-note").value="";
  $("review-first").replaceChildren();$("review-second").replaceChildren();$("review-answer").replaceChildren();
  activeCategory=null;
  current = data;
  setWorkspaceView("record");
  authMessage = ""; authError = "";
  updateLanguage();
  $("record-heading").focus();
}

$("language").addEventListener("click",()=>{ lang = lang === "en" ? "fr" : "en"; documentLang=lang; try{sessionStorage.setItem("mamasure-language",lang);}catch{} preparedDocument=null;shareMessage="";updateLanguage(); });
$("open-demo").addEventListener("click",()=>{++requestGeneration;showRecord(demoSummary());});
function leaveRecord(){
  if(!current)return;
  const active=linkHistory.some(row=>!row.revoked&&(!row.expires||row.expires*1000>Date.now()));
  if((shlBusy||active)&&!window.confirm(t(shlBusy?"exitBusy":"exitWarning")))return;
  ++requestGeneration;
  {
    // SMART JS stores its state under a random key referenced by SMART_KEY.
    try { const key=sessionStorage.getItem("SMART_KEY"); if(key)sessionStorage.removeItem(key);sessionStorage.removeItem("SMART_KEY"); } catch {}
    history.replaceState(null,"",location.pathname);
  }
  current=null;activeCategory=null;authMessage="";authError="";++sessionSequence;linkHistory=[];resetSharing();renderSharing();
  secondary=null;reviews=[];importMessage="";reviewMessage="";
  $("second-source").hidden=true;$("import-source").value="";$("second-items").replaceChildren();$("review-history").replaceChildren();$("review-note").value="";
  $("review-first").replaceChildren();$("review-second").replaceChildren();$("review-answer").replaceChildren();
  $("record").hidden=true;$("signed-out").hidden=false;
  for(const id of ["identity","source-badge","maternal-context","primary-source-name","source-one-items","record-status","source-import-date","comparison-first","comparison-second","preview-title","import-status","review-status","selection-count"])$(id).textContent="";
  $("demographics").replaceChildren();$("record-sections").replaceChildren();$("section-links").replaceChildren();
  $("comparison").hidden=true;setWorkspaceView("record");$("shl-passcode").value="";
  updateLanguage();$("open-demo").focus();
}
$("sign-out").addEventListener("click",leaveRecord);
$("brand-home").addEventListener("click",event=>{if(current){event.preventDefault();leaveRecord();}});

function loadSmartLibrary() {
  if (globalThis.FHIR?.oauth2) return Promise.resolve();
  return new Promise((resolve,reject)=>{
    const script = document.createElement("script");
    script.src="https://cdn.jsdelivr.net/npm/fhirclient@3.0.1/bundle/fhir-client.js";
    script.onload=()=>globalThis.FHIR?.oauth2 ? resolve() : reject(new Error("Library unavailable"));
    script.onerror=()=>reject(new Error("Library unavailable"));
    document.head.append(script);
  });
}

async function trySmart() {
  const generation = ++requestGeneration;
  const params = new URLSearchParams(location.search);
  const cameBack = params.has("code") || params.has("error") || params.has("state");
  let previous = false;
  try { previous = Boolean(sessionStorage.getItem("SMART_KEY")); } catch {}
  if (!cameBack && !previous) return;
  authMessage="loading";updateLanguage();
  try { await loadSmartLibrary(); }
  catch { if(generation===requestGeneration){authMessage="";authError="libraryError";updateLanguage();}return; }
  if(generation!==requestGeneration)return;
  try {
    const client = await FHIR.oauth2.ready(); // Authorize in launch.html; read using the authenticated client.
    const data = await loadSummary(client);
    if (generation !== requestGeneration) return;
    showRecord(data);
  } catch {
    if (generation !== requestGeneration) return;
    authMessage="";authError="authError";updateLanguage();
  }
}
updateLanguage();
window.addEventListener("load",trySmart,{once:true});
