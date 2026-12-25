// Explicit exact-match vocabulary; not an automatic medical translator.
import {frenchClinicalLabel} from "./record.mjs";
const extra={"vital-signs":"Signes vitaux",laboratory:"Laboratoire",unknown:"Inconnu",unavailable:"Indisponible",
 "Patient summary Document":"Résumé de santé de la patiente","Selected health information":"Informations de santé sélectionnées",
 "Unavailable":"Indisponible","days":"jours","beats/min":"batt./min","order":"Prescription","normal":"Normal"};
export function frenchLabel(value){
 if(typeof value!=="string")return value;
 const translated=frenchClinicalLabel(value);
 return translated!==value?translated:Object.hasOwn(extra,value)?extra[value]:value;
}
function translation(obj,key,lang,content){
 const ext={url:"http://hl7.org/fhir/StructureDefinition/translation",extension:[{url:"lang",valueCode:lang},{url:"content",valueString:content}]};
 (obj["_"+key]??={extension:[]}).extension.push(ext);
}
function localizeString(obj,key){
 const original=obj[key],fr=frenchLabel(original);
 if(typeof original==="string"&&fr!==original){obj[key]=fr;translation(obj,key,"en",original);}
}
// Structured FHIR display: keep all code/system identifiers. If a known
// concept is translated, use its text for display; never invent a French official
// terminology display. The original source text is retained as a translation.
export function localizeProjection(value,lang){
 if(lang!=="fr"||!value||typeof value!=="object")return;
 function walk(o){
  if(!o||typeof o!=="object"||Array.isArray(o)){if(Array.isArray(o))o.forEach(walk);return;}
  if(Array.isArray(o.coding)){
   const original=o.text||o.coding.find(c=>c.display)?.display;
   const code=o.coding[0]?.code;
   const candidate=original||code;
   const fr=frenchLabel(candidate);
   if(candidate&&fr!==candidate){
    o.text=fr;
    if(original)translation(o,"text","en",original);
    // Coding.display is optional; readers can use translated CodeableConcept.text.
    // Original codes and source records remain intact.
    for(const c of o.coding){
      if(typeof c.display==="string"){translation(c,"display","en",c.display);delete c.display;}
    }
   }else if(original&&!o.text)o.text=original;
  }else if(typeof o.text==="string")localizeString(o,"text");
  for(const k of ["valueString","description","occurrenceString","display","unit"])localizeString(o,k);
  for(const k of ["status","intent","criticality","severity"]){
   if(typeof o[k]==="string"&&frenchLabel(o[k])!==o[k])translation(o,k,"fr",frenchLabel(o[k]));
  }
  for(const [k,child] of Object.entries(o))if(!k.startsWith("_")&&k!=="coding")walk(child);
 }
 walk(value);
}
