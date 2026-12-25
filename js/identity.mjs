// Training-only patient binding. Never infer identity from demographic similarity.
const ROOT="https://example.invalid/mamasure-synthetic";
const idPattern=/^[A-Za-z0-9.-]{1,64}$/;
const clinical=new Set(["Condition","AllergyIntolerance","MedicationRequest","MedicationStatement","Immunization","Observation"]);
export const subjectOf=r=>["AllergyIntolerance","Immunization"].includes(r.resourceType)?r.patient:r.subject;
export function samePatient(a,b){
 return Boolean(a&&b&&idPattern.test(a.id||"")&&a.id===b.id&&
  (a.birthDate||"")===(b.birthDate||"")&&(a.gender||"")===(b.gender||"")&&
  JSON.stringify(a.name||[])===JSON.stringify(b.name||[]));
}
export function assertSourcePatient(resource,patient,source,base){
 if(!idPattern.test(patient?.id||"")||!clinical.has(resource?.resourceType))throw Error("patientMismatch");
 const relative="Patient/"+patient.id, permitted=new Set([relative]);
 if(source==="secondary")permitted.add(ROOT+"/"+relative);
 if(source==="smart"&&base){
  const u=new URL(base);if(!["https:","http:"].includes(u.protocol))throw Error("patientMismatch");
  permitted.add(u.href.replace(/\/$/,"")+"/"+relative);
 }
 if(!permitted.has(subjectOf(resource)?.reference))throw Error("patientMismatch");
}
export function assertSummaryIdentity(primary,secondary){
 if(primary?.patient?.resourceType!=="Patient"||!idPattern.test(primary.patient.id||""))throw Error("patientMismatch");
 if(secondary&&!samePatient(primary.patient,secondary.patient))throw Error("patientMismatch");
 for(const s of [primary,secondary].filter(Boolean))
  for(const section of Object.values(s.sections))for(const row of section.items||[])
    assertSourcePatient(row,s.patient,s.source,s.serverUrl);
}
export const sourceIdSystem=ROOT+"/source-patient-id";
export function documentPatient(bundle,expected){
 const entries=bundle?.entry||[],c=entries[0]?.resource;
 const pts=entries.filter(e=>e.resource?.resourceType==="Patient");
 if(c?.resourceType!=="Composition"||pts.length!==1||c.subject?.reference!==pts[0].fullUrl)throw Error("patientMismatch");
 const p=pts[0].resource,sourceIds=p.identifier?.filter(i=>i.system===sourceIdSystem)||[];
 if(sourceIds.length!==1||!idPattern.test(sourceIds[0].value||""))throw Error("patientMismatch");
 for(const e of entries)if(clinical.has(e.resource?.resourceType)&&subjectOf(e.resource)?.reference!==pts[0].fullUrl)throw Error("patientMismatch");
 if(expected){
  const projected={...p,id:sourceIds[0].value};
  if(!samePatient(projected,expected))throw Error("patientMismatch");
 }
 return {patient:p,sourceId:sourceIds[0].value};
}
