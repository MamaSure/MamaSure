import {HOSTED_SHL_ORIGIN} from "./hosting.mjs";
import {receiveLocalLink} from "./shl.mjs";
import {makeDocumentPdf,downloadPdfBytes,printDocumentFallback,documentFilename} from "./pdf-export.mjs";
const strings={
 en:{brand:"HL7 Edition · Local receiver",docLanguage:"Document shown in its original language; the received content is unchanged.",warning:"Fictional data only. Local receiver; not for clinical care.",title:"Receive a health document",intro:"Paste the local SMART Health Link, enter the recipient and passcode, then retrieve and decrypt the document.",link:"SMART Health Link",recipient:"Fictional recipient",passcode:"Passcode",receive:"Retrieve and decrypt",json:"Technical details (FHIR JSON)",downloadPdf:"Download PDF",download:"Download FHIR JSON",pdfWorking:"Preparing PDF…",pdfFailed:"Unable to create the PDF. You can still download the FHIR JSON.",pdfPrint:"Choose Save as PDF in the print dialog to preserve all characters.",success:"Document received and decrypted.",inactive:"This link has expired, been revoked or been disabled.",bad:"Incorrect passcode. Remaining attempts:",failed:"Unable to retrieve the local document. Check the link, server and passcode.",waiting:"Retrieving encrypted document…"},
 fr:{brand:"Édition HL7 · Réception locale",docLanguage:"Le document est affiché dans sa langue d’origine ; le contenu reçu reste inchangé.",warning:"Données fictives uniquement. Lecteur local ; ne pas utiliser pour les soins.",title:"Recevoir un document de santé",intro:"Ouvrez ou collez le lien de partage, indiquez le destinataire et saisissez le code d’accès pour consulter le document.",link:"SMART Health Link",recipient:"Destinataire fictif",passcode:"Code d’accès",receive:"Récupérer et déchiffrer",json:"Détails techniques (JSON FHIR)",downloadPdf:"Télécharger le PDF",download:"Télécharger le JSON FHIR",pdfWorking:"Préparation du PDF…",pdfFailed:"Impossible de créer le PDF. Vous pouvez toujours télécharger le JSON FHIR.",pdfPrint:"Choisissez Enregistrer au format PDF dans la fenêtre d’impression pour conserver tous les caractères.",success:"Document reçu et déchiffré.",inactive:"Ce lien a expiré, a été révoqué ou désactivé.",bad:"Code d’accès incorrect. Essais restants :",failed:"Impossible de récupérer le document local. Vérifiez le lien, le serveur et le code d’accès.",waiting:"Récupération du document chiffré…"}
};
let lang=new URLSearchParams(location.search).get("lang")==="fr"?"fr":"en",received=null,status="",attempts="",generation=0;
const localSite=["localhost","127.0.0.1","[::1]"].includes(location.hostname);
const hostedCopy={
 en:{brand:"HL7 Edition · Protected receiver",warning:"Fictional data only. Not for clinical care.",intro:"Open or paste the SMART Health Link, enter the recipient and passcode, then retrieve and decrypt the document.",failed:"Unable to retrieve the document. Check the link, server and passcode."},
 fr:{brand:"Édition HL7 · Réception protégée",warning:"Données fictives uniquement. Ne pas utiliser pour les soins.",failed:"Impossible de récupérer le document. Vérifiez le lien, le serveur et le code d’accès."}
};
const $=id=>document.getElementById(id),t=k=>(!localSite?hostedCopy[lang][k]:undefined)??strings[lang][k]??k;
const el=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
function update(){document.documentElement.lang=lang;for(const e of document.querySelectorAll("[data-r]"))e.textContent=t(e.dataset.r);$("receiver-lang").textContent=lang==="en"?"FR":"EN";$("receiver-lang").setAttribute("aria-label",lang==="en"?"Afficher en français":"Show in English");document.title="MamaSure · "+t("title");$("receiver-status").textContent=status?t(status)+(status==="bad"?" "+attempts:""):"";const note=$("document-language-note");note.hidden=!received||received.bundle.language===lang;note.textContent=t("docLanguage");}
function plainNarrative(xhtml){
 if(typeof xhtml!=="string")return "";
 // Interpret received XHTML only as text, never insert HTML into this page.
 const d=new DOMParser().parseFromString(xhtml,"application/xml");
 return [...d.documentElement.children].map(e=>e.textContent).filter(Boolean).join("\n")||d.documentElement.textContent||"";
}
function render(){
 $("received").hidden=!received;$("received-technical").open=false;$("received-sections").replaceChildren();$("received-json").textContent="";
 if(!received)return;
 const c=received.bundle.entry?.[0]?.resource;
 $("received-title").textContent=c?.title||"FHIR document";
 if(c?.text?.div)$("received-sections").append(el("p",plainNarrative(c.text.div)));
 for(const s of c?.section||[]){const block=el("section");block.className="preview-card";block.append(el("h3",s.title||""),el("p",plainNarrative(s.text?.div)));$("received-sections").append(block);}
 $("received-json").textContent=received.plaintext;
}
$("receiver-lang").addEventListener("click",()=>{const recipient=$("recipient");const preset=recipient.value==="Demo clinician"||recipient.value==="Professionnel de démonstration";lang=lang==="en"?"fr":"en";if(preset)recipient.value=lang==="fr"?"Professionnel de démonstration":"Demo clinician";update();});
if(location.hash.startsWith("#shlink:/")){$("receiver-link").value=location.hash.slice(1);history.replaceState(null,"",location.pathname+location.search);}
$("receiver-link").addEventListener("input",()=>{++generation;received=null;status="";$("receive").disabled=false;$("received-pdf-status").textContent="";update();render();});
$("receiver-form").addEventListener("submit",async event=>{
 event.preventDefault();const request=++generation;received=null;$("received-pdf-status").textContent="";render();status="waiting";update();$("receive").disabled=true;
 try{const result=await receiveLocalLink($("receiver-link").value.trim(),{recipient:$("recipient").value,passcode:$("receiver-passcode").value,origin:location.origin,hostedOrigin:localSite?"":HOSTED_SHL_ORIGIN});if(request!==generation)return;documentFilename(result.bundle,"json");received=result;status="success";$("receiver-passcode").value="";}catch(e){if(request!==generation)return;status=e.message==="incorrectPasscode"?"bad":e.message==="inactiveLink"?"inactive":"failed";attempts=String(e.remainingAttempts??"");}
 finally{if(request===generation){$("receive").disabled=false;update();render();}}
});
$("received-pdf").addEventListener("click",async()=>{
 if(!received)return;
 const snapshot=received;
 $("received-pdf").disabled=true;$("received-pdf-status").textContent=t("pdfWorking");
 try{const bytes=await makeDocumentPdf(snapshot.bundle);if(received!==snapshot)return;downloadPdfBytes(bytes,documentFilename(snapshot.bundle,"pdf"));$("received-pdf-status").textContent="";}
 catch(e){
  if(received!==snapshot)return;
  if(e.code==="pdfFont"){try{$("received-pdf-status").textContent=t("pdfPrint");printDocumentFallback(snapshot.bundle);}catch{$("received-pdf-status").textContent=t("pdfFailed");}}
  else $("received-pdf-status").textContent=t("pdfFailed");
 }finally{$("received-pdf").disabled=false;}
});
$("received-download").addEventListener("click",()=>{if(!received)return;const url=URL.createObjectURL(new Blob([received.plaintext],{type:"application/fhir+json"})),a=el("a");a.href=url;a.download=documentFilename(received.bundle,"json");document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);});
if(lang==="fr")$("recipient").value="Professionnel de démonstration";
update();
