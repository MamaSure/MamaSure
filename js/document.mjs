// Training-only FHIR R4 document builder. IPS candidate, not a conformance claim.
// Explicit projections: omit unselected resources and unresolved source references.
import { SECTIONS, describe, formatName, formatDisplayDate } from "./record.mjs";
import {assertSummaryIdentity,documentPatient} from "./identity.mjs";
import {localizeProjection,frenchLabel} from "./localize.mjs";
import { maternalGroup } from "./maternal.mjs";
const root="https://example.invalid/mamasure-synthetic";
const L="http://loinc.org";
// Preserve required-but-unknown facts explicitly rather than inventing clinical dates.
const absent=(reason="unknown")=>({extension:[{url:"http://hl7.org/fhir/StructureDefinition/data-absent-reason",valueCode:reason}]});
const sections={
 // LOINC identifiers and official English displays verified with
 // tx.fhir.org (LOINC 2.83). Titles remain patient-friendly and localized.
 medications:["10160-0","Medication summary","Résumé des médicaments","History of Medication use Narrative"],
 allergies:["48765-2","Allergies and intolerances","Allergies et intolérances","Allergies and adverse reactions Document"],
 problems:["11450-4","Problems","Pathologies","Problem list - Reported"],
 past:["11348-0","History of past illness","Antécédents médicaux","History of Past illness note"],
 immunizations:["11369-6","Immunizations","Vaccinations","History of Immunization note"],
 results:["30954-2","Results","Résultats","Relevant diagnostic tests/laboratory data note"],
 vitals:["8716-3","Vital signs","Signes vitaux","Vital signs note"],
 pregnancy:["10162-6","Pregnancy history","Antécédents et statut de grossesse","History of pregnancies Narrative"]
};
const order=Object.keys(sections);
const required=["medications","allergies","problems"];
// IPS 2.0.1 section entry resource types in the published Composition profile.
// This is a structural guard for the subset MamaSure actually emits, not a
// replacement for the official profile or terminology validator.
const allowedEntryTypes={
 medications:["MedicationRequest","MedicationStatement"],allergies:["AllergyIntolerance"],
 problems:["Condition"],past:["Condition"],immunizations:["Immunization"],
 results:["Observation"],vitals:["Observation"],pregnancy:["Observation"]
};
const sectionByLoinc=new Map(order.map(k=>[sections[k][0],k]));
const copy=structuredClone;
const txt=x=>typeof x==="string"?x:"";
const fields=(obj,keys)=>Object.fromEntries(keys.filter(k=>obj?.[k]!==undefined&&obj[k]!==null).map(k=>[k,copy(obj[k])]));
const code=(system,c,display)=>({coding:[{system,code:c,display}],text:display});
const concept=c=>{
 if(!c||typeof c!=="object")return undefined;
 const r=fields(c,["text"]);
 if(Array.isArray(c.coding)){const codes=c.coding.map(v=>fields(v,["system","version","code","display","userSelected"])).filter(v=>Object.keys(v).length);if(codes.length)r.coding=codes;}
 return Object.keys(r).length?r:undefined;
};
const quantity=q=>q&&typeof q==="object"?fields(q,["value","comparator","unit","system","code"]):undefined;
const period=p=>p&&typeof p==="object"?fields(p,["start","end"]):undefined;
const escape=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
const narrative=(lines,lang)=>({status:"generated",div:'<div xmlns="http://www.w3.org/1999/xhtml"'+(lang?' lang="'+lang+'" xml:lang="'+lang+'"':"")+'>'+lines.map(l=>"<p>"+escape(l)+"</p>").join("")+"</div>"});
const labels={
 en:{title:"International Patient Summary – demonstration draft",target:"Selected health information – demonstration draft",warning:"Fictional data only. Software-assembled preliminary document; not clinically reviewed or profile-validated.",
  empty:"No structured information available; this is not confirmation of absence.",error:"At least one source could not be read.",partial:"Only selected fields are included. Known terms are translated when French is selected; unrecognized source wording is preserved, not guessed.",notRecorded:"Not recorded",source:"Source",date:"Source date",status:"Recorded status",smart:"SMART sandbox",demo:"Fictional local sample",secondary:"Imported fictional collection",patient:"Patient",birth:"Date of birth",gender:"FHIR gender",author:"MamaSure demonstration software",review:"Patient-reported clarification",reviewVer:"Review version",verify:"Professional verification requested; not sent.",missingValue:"Value unavailable",unnamed:"Name not recorded",medicationUnknown:"Medication name unavailable",unknown:"Not recorded",current:"Currently taking (self-report)",past:"Taken in the past (self-report)",contested:"Does not recognize this information",unknownAnswer:"Does not know",professional:"To verify with a professional",narrativeOnly:"Narrative only: structured export unsupported for this item.",maternal:"Fictional maternal follow-up context. Current pregnancy status has not been clinically established.",withheld:"Selected document; omitted information is not an assertion of absence."},
 fr:{title:"Résumé international de la patiente – document préliminaire",target:"Informations de santé sélectionnées – projet de démonstration",warning:"Données fictives uniquement. Document préliminaire assemblé par logiciel, non revu cliniquement ni validé selon le profil.",
  empty:"Aucune information structurée disponible ; cela ne confirme pas son absence.",error:"Au moins une source n’a pas pu être lue.",partial:"Seuls les champs sélectionnés sont inclus. Les termes connus sont traduits. Les libellés non reconnus et les notes libres restent dans leur langue source ; aucune traduction médicale n’est devinée.",notRecorded:"Non renseigné",source:"Source",date:"Date de la source",status:"Statut enregistré",smart:"Bac à sable SMART",demo:"Dossier fictif local",secondary:"Collection fictive importée",patient:"Patiente",birth:"Date de naissance",gender:"Sexe/genre enregistré (FHIR)",author:"Logiciel de démonstration MamaSure",review:"Clarification déclarée par la patiente",reviewVer:"Version de revue",verify:"Vérification professionnelle demandée ; non transmise.",missingValue:"Valeur indisponible",unnamed:"Nom non renseigné",medicationUnknown:"Nom du médicament indisponible",unknown:"Non renseigné",current:"Prise actuelle déclarée",past:"Prise passée déclarée",contested:"Information non reconnue",unknownAnswer:"Ne sait pas",professional:"À vérifier avec un professionnel",narrativeOnly:"Texte uniquement : export structuré non pris en charge pour cet élément.",maternal:"Contexte fictif de suivi maternel. Statut actuel de grossesse non établi cliniquement.",withheld:"Document sélectif ; les données omises ne constituent pas une déclaration d’absence."}
};
const tFor=lang=>k=>labels[lang]?.[k]||labels.en[k]||k;
function group(r){
 if(r.resourceType==="Condition"){
  if(r.clinicalStatus?.coding?.some(c=>c.system==="http://terminology.hl7.org/CodeSystem/condition-clinical"&&["resolved","inactive","remission"].includes(c.code)))return "past";
  return "problems";
 }
 if(r.resourceType==="Observation"){
  if(["pregnancyOverview","pregnancyHistory"].includes(maternalGroup(r)))return "pregnancy";
  if(r.category?.some(c=>c.coding?.some(x=>x.system==="http://terminology.hl7.org/CodeSystem/observation-category"&&x.code==="vital-signs"))||
     r.code?.coding?.some(c=>c.system===L&&["85354-9","8480-6","8462-4","8302-2","29463-7","8867-4","8310-5","9279-1","2708-6"].includes(c.code)))return "vitals";
  return "results";
 }
 return SECTIONS.find(s=>s.type===r.resourceType)?.key;
}
const refKey=r=>r.resourceType+"/"+r.id;
export function listShareItems(primary,secondary){
 return [primary,secondary].filter(Boolean).flatMap(summary=>SECTIONS.flatMap(({key})=>(summary.sections[key]?.items||[]).map((r,i)=>({
   key:summary.source+":"+key+":"+i,source:summary.source,group:group(r),resource:r,ref:refKey(r)
 }))));
}
// Retain clinically meaningful values in the supported display projection, not entire source resources.
function project(r,patientRef){
 let o={resourceType:r.resourceType};
 const add=(k,v)=>{if(v!==undefined&&v!==null&&(!(typeof v==="object")||Object.keys(v).length))o[k]=v;};
 const requiredCode=k=>concept(r[k]);
 if(r.resourceType==="Condition"){
  if(!r.code)return null;
  o.subject=patientRef;add("code",requiredCode("code"));add("clinicalStatus",concept(r.clinicalStatus));add("verificationStatus",concept(r.verificationStatus));
  Object.assign(o,fields(r,["onsetDateTime","abatementDateTime","recordedDate"]));add("onsetPeriod",period(r.onsetPeriod));add("abatementPeriod",period(r.abatementPeriod));
 }else if(r.resourceType==="AllergyIntolerance"){
  if(!r.code)return null;o.patient=patientRef;
  add("code",requiredCode("code"));add("clinicalStatus",concept(r.clinicalStatus));add("verificationStatus",concept(r.verificationStatus));
  Object.assign(o,fields(r,["type","category","criticality","recordedDate","onsetDateTime"]));
  add("onsetPeriod",period(r.onsetPeriod));
  if(Array.isArray(r.reaction)){const reactions=r.reaction.map(x=>({...(x.substance?{substance:concept(x.substance)}:{}),manifestation:(x.manifestation||[]).map(concept).filter(Boolean),...fields(x,["severity","description","onset"])})).filter(x=>x.manifestation.length);if(reactions.length)o.reaction=reactions;}
 }else if(r.resourceType==="MedicationRequest"){
  if(!r.status||!r.intent)return null;
  const med=concept(r.medicationCodeableConcept)||(txt(r.medicationReference?.display)?{text:r.medicationReference.display}:undefined);
  if(!med)return null;o.subject=patientRef;o.medicationCodeableConcept=med;
  Object.assign(o,fields(r,["status","intent","authoredOn","doNotPerform"]));
  add("statusReason",concept(r.statusReason));
  if(Array.isArray(r.dosageInstruction)){const dosage=r.dosageInstruction.filter(x=>txt(x.text)).map(x=>({text:x.text}));if(dosage.length)o.dosageInstruction=dosage;}
 }else if(r.resourceType==="Immunization"){
  if(!r.status||!r.vaccineCode||!(r.occurrenceDateTime||r.occurrenceString))return null;
  o.patient=patientRef;add("vaccineCode",requiredCode("vaccineCode"));Object.assign(o,fields(r,["status","occurrenceDateTime","occurrenceString","primarySource"]));
 }else if(r.resourceType==="Observation"){
  if(!r.status||!r.code)return null;o.subject=patientRef;add("code",requiredCode("code"));
  Object.assign(o,fields(r,["status","effectiveDateTime","effectiveInstant","issued"]));add("effectivePeriod",period(r.effectivePeriod));
  if(Array.isArray(r.category)){const cat=r.category.map(concept).filter(Boolean);if(cat.length)o.category=cat;}
  // Preserve the available performer description without making an
  // unresolved external reference or asserting that MamaSure took a measurement.
  // For missing performers (including vital signs), say explicitly that the
  // information is unknown rather than fabricate a person or organization.
  o.performer=Array.isArray(r.performer)&&r.performer.length?r.performer.map(p=>
    txt(p?.display)?{display:p.display}:
      {...absent("unsupported"),display:"Performer information unavailable in this export"}):
    [{...absent(),display:"Performer information unavailable in this export"}];
  // An IPS laboratory result also requires an effective time.
  if(o.category?.some(c=>c.coding?.some(x=>x.system==="http://terminology.hl7.org/CodeSystem/observation-category"&&x.code==="laboratory"))){
    if(!o.effectiveDateTime&&!o.effectivePeriod){
      if(o.effectiveInstant){o.effectiveDateTime=o.effectiveInstant;delete o.effectiveInstant;}
      else o._effectiveDateTime=absent(r.effectiveTiming?"unsupported":"unknown");
    }
  }
  function obsValues(x){
    return {...fields(x,["valueString","valueBoolean","valueInteger","valueDateTime","valueTime"]),
     ...(x.valueQuantity?{valueQuantity:quantity(x.valueQuantity)}:{}),...(x.valueCodeableConcept?{valueCodeableConcept:concept(x.valueCodeableConcept)}:{}),
     ...(x.valueRange?{valueRange:{...(x.valueRange.low?{low:quantity(x.valueRange.low)}:{}),...(x.valueRange.high?{high:quantity(x.valueRange.high)}:{})}}:{}),
     ...(x.valuePeriod?{valuePeriod:period(x.valuePeriod)}:{}),...(x.valueRatio?{valueRatio:{...(x.valueRatio.numerator?{numerator:quantity(x.valueRatio.numerator)}:{}),...(x.valueRatio.denominator?{denominator:quantity(x.valueRatio.denominator)}:{})}}:{}),
     ...(x.dataAbsentReason?{dataAbsentReason:concept(x.dataAbsentReason)}:{})};
  }
  Object.assign(o,obsValues(r));if(Array.isArray(r.component)&&r.component.length)o.component=r.component.filter(x=>x.code).map(x=>({code:concept(x.code),...obsValues(x)}));
  // HL7 R4 Blood Pressure profile requires LOINC 85354-9. Historical
  // 55284-4 is discouraged by LOINC for combined results. Add the panel
  // coding ONLY when both explicitly coded components are present; preserve
  // the original coding, original measurements and provenance.
  // https://hl7.org/fhir/R4/bp.html ; https://loinc.org/55284-4/
  const hasCode=(c,k)=>c?.coding?.some(x=>x.system===L&&x.code===k);
  if(hasCode(o.code,"55284-4")&&!hasCode(o.code,"85354-9")&&
    ["8480-6","8462-4"].every(k=>o.component?.some(c=>hasCode(c.code,k)&&
      c.valueQuantity?.value!=null&&c.valueQuantity.system==="http://unitsofmeasure.org"&&c.valueQuantity.code==="mm[Hg]"))&&
    !Object.keys(obsValues(r)).length){
    o.code.coding.push({system:L,code:"85354-9"});
  }
  // Only normalize this verified official category display. The raw source
  // remains unchanged and continues to be identified by Provenance.
  for(const cat of o.category||[])for(const c of cat.coding||[]){
    if(c.system==="http://terminology.hl7.org/CodeSystem/observation-category"&&c.code==="vital-signs"&&c.display==="vital-signs"){
      cat.text??=c.display;c.display="Vital Signs";
    }
  }
 }else return null;
 if(["Condition","AllergyIntolerance","Observation"].includes(r.resourceType)&&!o.code)return null;
 return o;
}
function entry(resource){
 const id=crypto.randomUUID();return {fullUrl:"urn:uuid:"+id,resource:{...resource,id}};
}
function ref(e){return {reference:e.fullUrl};}
function patientProjection(p){
 const out={resourceType:"Patient",...fields(p,["gender","birthDate"])};
 if(Array.isArray(p.name)){const names=p.name.map(n=>fields(n,["use","text","family","given","prefix","suffix"])).filter(n=>Object.keys(n).length);if(names.length)out.name=names.map(n=>n.text||n.family||n.given?.length?n:{...n,_text:absent()});}
 // Source identifier is separate from the document-local UUID, not a global MPI claim.
 if(!out.birthDate)out._birthDate=absent();
 if(!out.name?.length)out.name=[{_text:absent()}];
 if(p.id)out.identifier=[{system:root+"/source-patient-id",value:p.id}];
 return out;
}
export function buildDocument(primary,secondary,history,{mode="ips",selected=[],includeReviews=mode==="ips",lang="en",now=new Date()}={}){
 if(!primary?.patient||!["ips","target"].includes(mode)||!["en","fr"].includes(lang))throw Error("invalidDocument");
 assertSummaryIdentity(primary,secondary);
 const t=tFor(lang), items=listShareItems(primary,secondary), selection=new Set(selected);
 if(mode==="target"&&(!selection.size||[...selection].some(k=>!items.some(x=>x.key===k))))throw Error("invalidSelection");
 const rows=mode==="ips"?items:items.filter(x=>selection.has(x.key));
 const p=entry(patientProjection(primary.patient));const pRef=ref(p);
 const identity=[t("patient")+": "+(formatName(primary.patient)||t("unknown")),t("birth")+": "+(primary.patient.birthDate||t("unknown")),t("gender")+": "+(lang==="fr"?({female:"féminin",male:"masculin",other:"autre",unknown:"inconnu"}[primary.patient.gender]||primary.patient.gender||t("unknown")):(primary.patient.gender||t("unknown")))];
 p.resource.language=lang;p.resource.text=narrative(identity,lang);
 const author=entry({resourceType:"Device",language:lang,status:"active",deviceName:[{name:t("author"),type:"user-friendly-name"}],text:narrative([t("author")],lang)});
 const entries=[p,author], provenance=[], groups=Object.fromEntries(order.map(k=>[k,{lines:[],displayLines:[],refs:[]}]));
 const emitted=new Map(), nowIso=now.toISOString();
 for(const x of rows){
  const data=describe(x.resource,t,{lang,source:x.source}), g=groups[x.group];
  const readable=describe(x.resource,t,{lang,source:x.source,readable:true});
  const format=d=>t("source")+": "+t(x.source)+" · "+d.name+" · "+t("date")+": "+(d.date||t("unknown"))+" · "+t("status")+": "+(d.status||t("unknown"));
  let line=format(data);const originalPrefix=line;
  const translated=v=>lang==="fr"?frenchLabel(v):v;
  let projected=project(x.resource,pRef);
  if(projected?.doNotPerform===true)line+=" · "+(lang==="fr"?"Prescription de ne pas administrer (indication de la source)":"Order not to administer (source flag)");
  // IPS MedicationRequest's doNotPerform pattern is false. A negative
  // prescription must not become a positive prescription; retain the warning
  // as narrative in the IPS, and retain the exact resource in targeted export.
  if(mode==="ips"&&projected?.resourceType==="MedicationRequest"&&projected.doNotPerform===true){
    if(projected.dosageInstruction)line+=" · "+projected.dosageInstruction.map(d=>translated(d.text)).join("; ");
    projected=null;
  }
  if(projected){
    if(projected.dosageInstruction)line+=" · "+projected.dosageInstruction.map(d=>translated(d.text)).join("; ");
    if(projected.reaction)line+=" · "+projected.reaction.map(a=>a.manifestation.map(m=>translated(m.text||m.coding?.[0]?.display||m.coding?.[0]?.code||"")).join(", ")).join("; ");
    localizeProjection(projected,lang);projected.language=lang;
    projected.meta={source:root+"/source/"+x.source};projected.text=narrative([line],lang);
    const e=entry(projected);entries.push(e);g.refs.push(ref(e));
    emitted.set(x.source+":"+x.ref,e);
    provenance.push(entry({resourceType:"Provenance",language:lang,target:[ref(e)],recorded:nowIso,agent:[{who:ref(author)}],text:narrative([t("source")+": "+t(x.source)+" · "+x.ref],lang),
      entity:[{role:"source",what:{identifier:{system:root+"/source/"+x.source,value:x.resource.id||x.ref},display:t(x.source)+" · "+x.ref}}]}));
  }else line+=" · "+t("narrativeOnly");
  g.lines.push(line);g.displayLines.push(format(readable)+line.slice(originalPrefix.length));
 }
 // Preserve explicit intra-source member links only when both resources are
 // included. In particular, pregnancy status can reference the recorded EDD.
 // Never pull an unselected clinical entry into a targeted share.
 for(const x of rows){
   const e=emitted.get(x.source+":"+x.ref);
   if(!e||x.resource.resourceType!=="Observation"||!Array.isArray(x.resource.hasMember))continue;
   const members=x.resource.hasMember.map(m=>emitted.get(x.source+":"+m.reference)).filter(Boolean);
   if(members.length)e.resource.hasMember=members.map(ref);
 }
 // Only the latest explicitly recorded clarification for a reviewed secondary item.
 // Targeted share includes no review unless opted in AND its linked source entries are selected.
 const latest=new Map();
 for(const h of history||[])latest.set(h.secondary.source+":"+h.secondary.ref,h);
 const selectedSourceRows=new Set(rows.map(x=>x.source+":"+x.ref));
 const reviewVersions=[];
 if(includeReviews)for(const h of latest.values()){
   if(h.patientId!==primary.patient.id||!selectedSourceRows.has(h.secondary.source+":"+h.secondary.ref)||
       (h.primary&&!selectedSourceRows.has(h.primary.source+":"+h.primary.ref)))continue;
   const r=h.secondary.resource,g=groups[group(r)];if(!g)continue;
   const a=h.answer==="unknown"?"unknownAnswer":h.answer;
   const line=t("review")+" "+h.version+" · "+(describe(r,t,{lang,source:h.secondary.source}).name)+" · "+t(a)+" · "+h.assertedAt+
      (h.note?" · "+h.note:"")+(h.professionalReviewRequested?" · "+t("verify"):"");
   g.lines.push(line);g.displayLines.push(t("review")+" "+h.version+" · "+describe(r,t,{lang,source:h.secondary.source,readable:true}).name+" · "+t(a)+" · "+formatDisplayDate(h.assertedAt,lang)+(h.note?" · "+h.note:"")+(h.professionalReviewRequested?" · "+t("verify"):""));reviewVersions.push(h.version);
   // Explicit positive/negative use statements remain separate from source prescriptions.
   const med=concept(r.medicationCodeableConcept);
   if(r.resourceType==="MedicationRequest"&&med&&["current","past"].includes(h.answer)){
     const related=[h.primary,h.secondary].filter(Boolean).map(x=>emitted.get(x.source+":"+x.ref)).filter(Boolean);
     const statement=entry({resourceType:"MedicationStatement",status:h.answer==="current"?"active":"stopped",medicationCodeableConcept:med,
       subject:pRef,dateAsserted:h.assertedAt,_effectiveDateTime:absent(),informationSource:pRef, ...(related.length?{derivedFrom:related.map(ref)}:{}),note:[{text:line}],language:lang,text:narrative([line],lang)});
     localizeProjection(statement.resource,lang);
     entries.push(statement);g.refs.push(ref(statement));
     provenance.push(entry({resourceType:"Provenance",language:lang,target:[ref(statement)],recorded:nowIso,agent:[{who:pRef}],text:narrative([t("review")+" "+h.version+" · "+h.assertedAt],lang),
        ...(related.length?{entity:related.map(e=>({role:"source",what:ref(e)}))}:{})}));
   }
 }

 const docSections=[],preview=[];
 for(const k of order){
  const g=groups[k];if(mode==="ips"&&required.includes(k)&&!g.refs.length){g.lines.push(t("empty"));g.displayLines.push(t("empty"));}
  if(mode==="ips"&&k!=="pregnancy"){
    const key=k==="past"?"problems":k==="vitals"?"results":k;
    if([primary,secondary].filter(Boolean).some(s=>s.sections[key]?.state==="error")&&(required.includes(k)||g.lines.length)){g.lines.push(t("error"));g.displayLines.push(t("error"));}
  }
  if(!g.lines.length)continue;
  const [loinc,en,fr,officialDisplay]=sections[k],title=lang==="fr"?fr:en;
  // Coding.display is optional: use the verified English name in English;
  // in French, keep the localized text separately, not as an unverified
  // translation of the terminology's official display.
  const sectionCode={coding:[{system:L,code:loinc,...(lang==="en"?{display:officialDisplay}:{})}],text:title};
  docSections.push({title,code:sectionCode,text:narrative(g.lines,lang),...(g.refs.length?{entry:g.refs}:mode==="ips"&&required.includes(k)?{emptyReason:code("http://terminology.hl7.org/CodeSystem/list-empty-reason","unavailable","Unavailable")}:{})});
  preview.push({title,lines:g.lines.slice(),displayLines:g.displayLines.slice()});
 }
 if(!docSections.length)throw Error("emptyDocument");
 const title=t(mode==="ips"?"title":"target");
 const summary=[t("warning"),t("partial"),...(mode==="target"?[t("withheld")]:[]),...identity];
 const composition=entry({resourceType:"Composition",language:lang,status:"preliminary",type:mode==="ips"?code(L,"60591-5","Patient summary Document"):{text:"Selected health information"},
    subject:pRef,date:nowIso,author:[ref(author)],title,text:narrative(summary,lang),section:docSections});
 if(lang==="fr"){localizeProjection(composition.resource.type,lang);for(const section of composition.resource.section)if(section.emptyReason)localizeProjection(section.emptyReason,lang);}
 const id=crypto.randomUUID();
 const bundle={resourceType:"Bundle",id,language:lang,identifier:{system:"urn:ietf:rfc:3986",value:"urn:uuid:"+id},
    type:"document",timestamp:nowIso,entry:[composition,...entries,...provenance]};
 verifyDocument(bundle,mode,primary.patient);
 return {bundle,preview:{title,summary,displaySummary:summary.map(l=>l.startsWith(t("birth")+": ")?t("birth")+": "+(formatDisplayDate(primary.patient.birthDate,lang)||t("unknown")):l),sections:preview},reviewVersions};
}
export function verifyDocument(b,mode,expected){
 if(b?.resourceType!=="Bundle"||b.type!=="document"||!b.identifier?.system||!b.identifier?.value||!b.timestamp||b.entry?.[0]?.resource?.resourceType!=="Composition")throw Error("invalidDocument");
 const urls=new Set(b.entry.map(e=>e.fullUrl));
 if(urls.size!==b.entry.length||b.entry.some(e=>!/^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(e.fullUrl)||e.fullUrl!=="urn:uuid:"+e.resource.id))throw Error("invalidIdentity");
 const comp=b.entry[0].resource;
 documentPatient(b,expected?{...patientProjection(expected),id:expected.id}:undefined);
 if(!comp.section?.length||!comp.author?.length||!comp.subject||!comp.text?.div)throw Error("invalidComposition");
 if(mode==="ips"&&required.some(k=>!comp.section.some(s=>s.code?.coding?.[0]?.code===sections[k][0]&&(s.entry?.length||s.emptyReason))))throw Error("missingPAM");
 const entriesByUrl=new Map(b.entry.map(e=>[e.fullUrl,e.resource]));
 const sectionCodes=new Set(),clinicalRefs=new Set();
 for(const s of comp.section){
  if(!s.title||!s.text?.div||s.entry?.length&&s.emptyReason)throw Error("invalidSection");
  const c=s.code?.coding?.find(c=>c.system===L),key=sectionByLoinc.get(c?.code);
  if(!key||sectionCodes.has(key))throw Error("invalidSection");
  sectionCodes.add(key);
  for(const x of s.entry||[]){
   const r=entriesByUrl.get(x.reference);
   if(!r||!allowedEntryTypes[key].includes(r.resourceType)||clinicalRefs.has(x.reference))throw Error("invalidSectionEntry");
   clinicalRefs.add(x.reference);
  }
 }
 for(const e of b.entry){
  if(Object.values(allowedEntryTypes).flat().includes(e.resource.resourceType)&&!clinicalRefs.has(e.fullUrl))throw Error("unsectionedClinicalEntry");
 }
 function walk(o){
  if(!o||typeof o!=="object")return;
  if(typeof o.reference==="string"&&!urls.has(o.reference))throw Error("unresolvedReference");
  for(const v of Object.values(o))walk(v);
 }
 walk(b);return true;
}
