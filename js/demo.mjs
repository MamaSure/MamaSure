// Local, entirely fictional test data. This is not a SMART sandbox response.
const patient = { resourceType: "Patient", id: "mama-demo-01", name: [{use:"official",given:["Amina"],family:"Demo"}], gender:"female",birthDate:"1995-09-16" };
const subject = {reference:"Patient/mama-demo-01"};
const concept = (text, code, system) => ({text, ...(code ? {coding:[{system,code,display:text}]} : {})});
const status = (code,system) => ({coding:[{system,code}]});
const quantity = (value,unit,code) => ({value,unit,code,system:"http://unitsofmeasure.org"});
// Friendly UI text stays short; Coding.display is the official LOINC name.
const loincDisplay={"85354-9":"Blood pressure panel with all children optional","2085-9":"Cholesterol in HDL [Mass/volume] in Serum or Plasma","2089-1":"Cholesterol in LDL [Mass/volume] in Serum or Plasma","11778-8":"Delivery date Estimated","11884-4":"Gestational age Estimated","11996-6":"[#] Pregnancies","11977-6":"[#] Parity","55283-6":"Fetal Heart rate","718-7":"Hemoglobin [Mass/volume] in Blood","882-1":"ABO and Rh group [Type] in Blood"};
const loinc = (text,code) => ({text,coding:[{system:"http://loinc.org",code,display:loincDisplay[code]||text}]});
const category = c => [{coding:[{system:"http://terminology.hl7.org/CodeSystem/observation-category",code:c}]}];
// Dates deliberately describe one fictional prenatal encounter, not today's gestation.
// 24 weeks + 3 days on 2026-12-09 corresponds to an estimated due date of 2027-03-28.
const visit="2026-12-09";
const obs=(id,code,values,cat=null,date=visit)=>({resourceType:"Observation",id,subject,status:"final",...(cat?{category:category(cat)}:{}),code,effectiveDateTime:date,...values});
const items = {
  problems: [
    {resourceType:"Condition",id:"cond-demo-01",subject,code:concept("History of anemia"),clinicalStatus:status("resolved","http://terminology.hl7.org/CodeSystem/condition-clinical"),verificationStatus:status("confirmed","http://terminology.hl7.org/CodeSystem/condition-ver-status"),recordedDate:"2025-05-02"}
  ],
  allergies: [
    {resourceType:"AllergyIntolerance",id:"allergy-demo-01",patient:subject,code:concept("Penicillin"),clinicalStatus:status("active","http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical"),verificationStatus:status("confirmed","http://terminology.hl7.org/CodeSystem/allergyintolerance-verification"),recordedDate:"2024-10-20"}
  ],
  medications: [
    {resourceType:"MedicationRequest",id:"med-demo-01",subject,medicationCodeableConcept:concept("Prenatal vitamin"),status:"active",intent:"order",authoredOn:"2026-10-11"}
  ],
  immunizations: [
    {resourceType:"Immunization",id:"imm-demo-01",patient:subject,status:"completed",vaccineCode:concept("Tdap","115","http://hl7.org/fhir/sid/cvx"),occurrenceDateTime:"2025-02-12",primarySource:true},
    {resourceType:"Immunization",id:"imm-demo-02",patient:subject,status:"completed",vaccineCode:concept("Hep B, adult","43","http://hl7.org/fhir/sid/cvx"),occurrenceDateTime:"2023-03-14",primarySource:true}
  ],
  results: [
    {resourceType:"Observation",id:"obs-demo-01",subject,status:"final",category:category("vital-signs"),code:loinc("Blood pressure panel","85354-9"),effectiveDateTime:"2026-12-09",component:[
      {code:loinc("Systolic blood pressure","8480-6"),valueQuantity:quantity(116,"mmHg","mm[Hg]")},{code:loinc("Diastolic blood pressure","8462-4"),valueQuantity:quantity(74,"mmHg","mm[Hg]")}]},
    {resourceType:"Observation",id:"obs-demo-02",subject,status:"final",category:category("vital-signs"),code:loinc("Body height","8302-2"),effectiveDateTime:"2026-12-09",valueQuantity:quantity(165,"cm","cm")},
    {resourceType:"Observation",id:"obs-demo-03",subject,status:"final",category:category("laboratory"),code:loinc("HDL cholesterol","2085-9"),effectiveDateTime:"2026-12-09",valueQuantity:quantity(53,"mg/dL","mg/dL")},
    {resourceType:"Observation",id:"obs-demo-04",subject,status:"final",category:category("laboratory"),code:loinc("LDL cholesterol","2089-1"),effectiveDateTime:"2026-12-09",dataAbsentReason:{text:"Not available",coding:[{system:"http://terminology.hl7.org/CodeSystem/data-absent-reason",code:"unknown",display:"Unknown"}]}},
    obs("obs-demo-preg-status",loinc("Pregnancy status","82810-3"),{valueCodeableConcept:concept("Pregnant","LA15173-0","http://loinc.org"),hasMember:[{reference:"Observation/obs-demo-due"}]}),
    obs("obs-demo-gestation",loinc("Gestational age","11884-4"),{valueQuantity:quantity(171,"days","d")}),
    obs("obs-demo-due",loinc("Estimated due date","11778-8"),{valueDateTime:"2027-03-28"}),
    obs("obs-demo-trimester",concept("Pregnancy trimester"),{valueString:"Second trimester"}),
    obs("obs-demo-gravida",loinc("Number of pregnancies","11996-6"),{valueInteger:2}),
    obs("obs-demo-parity",loinc("Parity","11977-6"),{valueInteger:1}),
    obs("obs-demo-outcome",concept("Previous pregnancy"),{valueString:"Vaginal birth at term in 2024"}),
    obs("obs-demo-visit",concept("Prenatal visit summary"),{valueString:"Routine prenatal follow-up documented"}),
    obs("obs-demo-ultrasound",concept("Obstetric ultrasound summary"),{valueString:"Single intrauterine fetus; anatomy survey documented"},null,"2026-11-11"),
    obs("obs-demo-fhr",loinc("Fetal Heart rate","55283-6"),{valueQuantity:quantity(148,"beats/min","/min")}),
    obs("obs-demo-hgb",loinc("Hemoglobin","718-7"),{valueQuantity:quantity(11.8,"g/dL","g/dL")},"laboratory"),
    obs("obs-demo-blood-group",loinc("ABO and Rh group","882-1"),{valueCodeableConcept:concept("O positive")},"laboratory","2026-10-11"),
    obs("obs-demo-weight",loinc("Body weight","29463-7"),{valueQuantity:quantity(68,"kg","kg")},"vital-signs")
  ]
};
export function demoSummary() {
  return structuredClone({patient, source:"demo",
    sections: Object.fromEntries(Object.entries(items).map(([key,rows])=>[key,{state:"ok",items:rows}]))});
}
