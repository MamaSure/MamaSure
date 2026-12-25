// Presentation groups for maternal observations. These do not change SMART scopes,
// source data or the document's selected-entry boundaries.
// Exact display labels for unencoded demonstration descriptions. These are UI
// group keys, not clinical terminology mappings or assertions.
const textGroups=new Map([
 ["Pregnancy trimester","pregnancyOverview"],["Trimestre de grossesse","pregnancyOverview"],
 ["Previous pregnancy","pregnancyHistory"],["Grossesse précédente","pregnancyHistory"],
 ["Prenatal visit summary","prenatalFollowup"],["Résumé de la consultation prénatale","prenatalFollowup"],
 ["Obstetric ultrasound summary","prenatalFollowup"],["Résumé de l’échographie obstétricale","prenatalFollowup"]
]);
export const RECORD_GROUPS=["pregnancyOverview","pregnancyHistory","problems","allergies","medications","immunizations","prenatalFollowup","results"];
const loinc="http://loinc.org";
// Historical normal pregnancy must be explicit, confirmed, resolved and dated.
export function isRecordedPastPregnancy(r){
 const code=(concept,system,value)=>concept?.coding?.some(c=>c.system===system&&c.code===value);
 return r?.resourceType==="Condition" &&
  code(r.code,"http://snomed.info/sct","72892002") &&
  code(r.clinicalStatus,"http://terminology.hl7.org/CodeSystem/condition-clinical","resolved") &&
  code(r.verificationStatus,"http://terminology.hl7.org/CodeSystem/condition-ver-status","confirmed") &&
  typeof r.onsetDateTime==="string" && typeof r.abatementDateTime==="string" &&
  Number.isFinite(Date.parse(r.onsetDateTime)) && Number.isFinite(Date.parse(r.abatementDateTime)) &&
  Date.parse(r.onsetDateTime)<=Date.parse(r.abatementDateTime);
}
export function maternalGroup(r){
 if(isRecordedPastPregnancy(r))return "pregnancyHistory";
 if(r?.resourceType!=="Observation")return null;
 for(const c of r.code?.coding||[]){
  if(c.system===loinc){
   if(["82810-3","11778-8","11884-4"].includes(c.code))return "pregnancyOverview";
   if(["11996-6","11977-6"].includes(c.code))return "pregnancyHistory";
   if(c.code==="55283-6")return "prenatalFollowup";
  }

 }
 return !r.code?.coding?.length ? (textGroups.get(r.code?.text)||null) : null;
}
export function recordGroups(summary){
 const groups=Object.fromEntries(RECORD_GROUPS.map(key=>[key,{state:"ok",items:[]}]));
 for(const [key,section] of Object.entries(summary.sections)){
  if(key==="results" || key==="problems"){
   if(key==="results")for(const k of ["pregnancyOverview","prenatalFollowup","results"])groups[k].state=section.state;
   else groups.problems.state=section.state;
   for(const r of section.items)groups[maternalGroup(r)||key].items.push(r);
  }else if(groups[key])groups[key]={state:section.state,items:section.items.slice()};
 }
 // Pregnancy history may contain either Condition or Observation. An error in
 // one resource search does not hide available records from the other.
 const states=[summary.sections.problems?.state,summary.sections.results?.state];
 groups.pregnancyHistory.state=states.every(state=>state==="error")?"error":
   states.some(state=>state==="error")?"partial":"ok";
 return groups;
}
// Do not use demographic characteristics, missing values, or a timeless default
// to infer pregnancy. Only an explicitly recorded Pregnancy status is displayed.
export function recordedPregnancy(summary){
 const rows=(summary.sections.results?.items||[]).filter(r=>r.code?.coding?.some(c=>c.system===loinc&&c.code==="82810-3")&&r.effectiveDateTime&&["final","amended","corrected"].includes(r.status));
 return rows.length===1?rows[0]:null; // conflicting/multiple records need review
}

// Reuse display categories for selection, including both sources; keys remain
// the exact identifiers returned by listShareItems for the document builder.
export function shareGroups(rows){
 const groups=Object.fromEntries(RECORD_GROUPS.map(key=>[key,[]]));
 const general={Condition:"problems",AllergyIntolerance:"allergies",MedicationRequest:"medications",Immunization:"immunizations",Observation:"results"};
 for(const row of rows){
  const key=maternalGroup(row.resource)||general[row.resource.resourceType];
  if(!key)throw Error("Unsupported selection category");
  groups[key].push(row);
 }
 return groups;
}
export function matchesShareSearch(text,query){
 const normalized=value=>String(value).normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().trim();
 const haystack=normalized(text);
 return normalized(query).split(/\s+/).every(term=>haystack.includes(term));
}
