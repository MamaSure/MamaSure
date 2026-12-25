// HL7 training-only: two synthetic sources, explicit linkage, manual comparison.
// No clinical matching algorithm, no clinical decision support, no EHR writes.
import { SECTIONS } from "./record.mjs";
const root = "https://example.invalid/mamasure-synthetic";
const marker = root + "/bundle-kind";
const fhirId = /^[A-Za-z0-9.-]{1,64}$/;
const types = new Map(SECTIONS.map(({type,key})=>[type,key]));
const ref = r => r.resourceType === "AllergyIntolerance" ? r.patient?.reference : r.subject?.reference;
const patientUrl = id => root+"/Patient/"+id;
const resourceKey = r => r.resourceType+"/"+r.id;
const fail = code => { throw new Error(code); };

function sameIdentity(a,b) {
  // Demonstration-only binding; a FHIR Patient id is not a global identity.
  return a?.id === b?.id && (a.birthDate || "") === (b.birthDate || "") &&
    JSON.stringify(a.name || []) === JSON.stringify(b.name || []);
}
export function makeSecondBundle(summary, now=new Date()) {
  const p = summary.patient;
  if (!fhirId.test(p?.id || "")) fail("invalidPatient");
  const patient = {resourceType:"Patient",id:p.id, ...(p.name ? {name:structuredClone(p.name)} : {}),
    ...(p.birthDate ? {birthDate:p.birthDate} : {}), ...(p.gender ? {gender:p.gender} : {})};
  const subject = {reference:patientUrl(p.id)};
  // Existing medication name is used solely to make a fictional comparison possible.
  const first = summary.sections.medications.items.find(r=>r.medicationCodeableConcept);
  const medication = first ? structuredClone(first.medicationCodeableConcept) : {text:"Fictional prenatal vitamin"};
  const rows = [
    patient,
    {resourceType:"MedicationRequest",id:"second-demo-rx",status:first?.status==="active"?"stopped":"active",intent:"order",
     medicationCodeableConcept:medication,subject,authoredOn:now.toISOString().slice(0,10)},
    {resourceType:"Observation",id:"second-demo-observation",status:"final",category:[{coding:[{system:"http://terminology.hl7.org/CodeSystem/observation-category",code:"vital-signs"}]}],code:{coding:[{system:"http://loinc.org",code:"8302-2",display:"Body height"}],text:"Body height"},
     subject,effectiveDateTime:now.toISOString().slice(0,10),valueQuantity:{value:165,unit:"cm",system:"http://unitsofmeasure.org",code:"cm"}}
  ];
  return {resourceType:"Bundle",type:"collection",identifier:{system:marker,value:"fictional-second-source"},
    timestamp:now.toISOString(),entry:rows.map(r=>({fullUrl:root+"/"+resourceKey(r),resource:r}))};
}

// Narrow import contract for generated demo collections only; not general FHIR validation.
export function importSecondBundle(bundle, summary) {
  if (bundle?.resourceType!=="Bundle" || bundle.type!=="collection" ||
      bundle.identifier?.system!==marker || bundle.identifier?.value!=="fictional-second-source" ||
      !Array.isArray(bundle.entry) || bundle.entry.length<2 || bundle.entry.length>101) fail("invalidBundle");
  const entries=bundle.entry;
  const patients=entries.filter(e=>e?.resource?.resourceType==="Patient");
  if (patients.length!==1 || !sameIdentity(patients[0].resource,summary.patient) ||
      patients[0].fullUrl!==patientUrl(summary.patient.id)) fail("wrongPatient");
  const keys=new Set(), urls=new Set(), sections=Object.fromEntries(SECTIONS.map(({key})=>[key,{state:"ok",items:[]}]));
  for(const e of entries) {
    const r=e?.resource;
    if(!r || typeof r.id!=="string" || !fhirId.test(r.id) || typeof e.fullUrl!=="string" ||
       e.fullUrl!==root+"/"+resourceKey(r) || keys.has(resourceKey(r)) || urls.has(e.fullUrl)) fail("invalidBundle");
    keys.add(resourceKey(r));urls.add(e.fullUrl);
    if(r.resourceType==="Patient")continue;
    if(!types.has(r.resourceType) || ref(r)!==patientUrl(summary.patient.id))fail("invalidResource");
    // Required display shapes for the supported demo types, not a full profile validator.
    if (r.resourceType==="MedicationRequest" && (!r.medicationCodeableConcept || typeof r.status!=="string" || typeof r.intent!=="string")) fail("invalidResource");
    if (r.resourceType==="Observation" && (!r.code || typeof r.status!=="string" || (r.component!=null&&!Array.isArray(r.component)))) fail("invalidResource");
    if (r.resourceType==="Condition" && !r.code) fail("invalidResource");
    if (r.resourceType==="AllergyIntolerance" && !r.code) fail("invalidResource");
    if (r.resourceType==="Immunization" && (!r.vaccineCode || typeof r.status!=="string")) fail("invalidResource");
    sections[types.get(r.resourceType)].items.push(structuredClone(r));
  }
  return {patient:structuredClone(patients[0].resource),source:"secondary",sections,
    bundle:structuredClone(bundle),importedAt:new Date().toISOString()};
}

export function reviewOptions(type) {
  return type==="MedicationRequest" ? ["current","past","contested","unknown","professional"] :
    ["unknown","professional"];
}
export function listReviewable(summary) {
  if (!summary) return [];
  return ["medications","problems","allergies"].flatMap(key => (summary.sections[key]?.items||[])
    .filter(r=>fhirId.test(r.id || ""))
    .map(r=>({key:resourceKey(r),resource:r})));
}
export function createReview(history,primary,secondary,input,now=new Date()) {
  const a=listReviewable(primary).find(x=>x.key===input.primary);
  const b=listReviewable(secondary).find(x=>x.key===input.secondary);
  if(!b || (input.primary && (!a || a.resource.resourceType!==b.resource.resourceType)))fail("invalidSelection");
  if(!reviewOptions(b.resource.resourceType).includes(input.answer))fail("invalidAnswer");
  if(typeof input.note!=="string" || input.note.length>500)fail("invalidNote");
  const at=now.toISOString();
  const event={id:"review-"+(history.length+1),version:history.length+1,patientId:primary.patient.id,
    primary:a ? {source:primary.source,ref:a.key,resource:structuredClone(a.resource)} : null,
    secondary:{source:"secondary",ref:b.key,resource:structuredClone(b.resource)},
    answer:input.answer,note:input.note.trim(),assertedBy:"patient-self-report",assertedAt:at,
    professionalReviewRequested:input.answer==="professional" || input.answer==="unknown" || input.answer==="contested"};
  return [...history, event];
}
