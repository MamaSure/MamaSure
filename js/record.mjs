import {assertSourcePatient} from "./identity.mjs";
import {isRecordedPastPregnancy} from "./maternal.mjs";
// FHIR R4 read helpers. Source resources remain unchanged; display formatting is separate.
export const SECTIONS = [
  { key: "problems", type: "Condition" },
  { key: "allergies", type: "AllergyIntolerance" },
  { key: "medications", type: "MedicationRequest" },
  { key: "immunizations", type: "Immunization" },
  { key: "results", type: "Observation" }
];

export async function loadSummary(client) {
  const id = client?.patient?.id;
  if (!id) throw new Error("Missing SMART patient context");
  const patient = await client.patient.read();
  if (patient?.resourceType !== "Patient" || patient.id !== id) {
    throw new Error("Patient context mismatch");
  }
  const sections = await Promise.all(SECTIONS.map(async ({key,type}) => {
    try {
      const rows = await client.request(type + "?patient=" + encodeURIComponent(id) + "&_count=20",
        { flat: true, pageLimit: 0 });
      if (!Array.isArray(rows) || rows.some(r => r?.resourceType !== type)) {
        throw new Error("Unexpected FHIR search response");
      }
      for(const row of rows)assertSourcePatient(row,patient,"smart",client.state?.serverUrl);
      // A search returning no resources is distinct from a failed request.
      return [key, { state: "ok", items: rows }];
    } catch(error) {
      if(error.message==="patientMismatch")throw error;
      // Do not expose raw exceptions, URLs or token-bearing details on screen.
      return [key, { state: "error", items: [] }];
    }
  }));
  return { patient, source: "smart",serverUrl:client.state?.serverUrl, sections: Object.fromEntries(sections) };
}

export function codeText(value) {
  if (!value) return "";
  return value.text || value.coding?.find(c => c.display)?.display || value.coding?.find(c => c.code)?.code || "";
}

export function formatName(patient) {
  const names = Array.isArray(patient.name) ? patient.name : [];
  const name = names.find(n => n.use === "official") || names[0];
  if (!name) return "";
  return name.text || [ ...(name.given || []), name.family ].filter(Boolean).join(" ");
}

// Partial/invalid FHIR dates are displayed as provided, but not used to invent an age.
export function formatAge(birthDate, now = new Date()) {
  if (typeof birthDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const [year, month, day] = birthDate.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month-1, day));
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month-1 ||
      parsed.getUTCDate() !== day || parsed > now) return null;
  const y = now.getUTCFullYear() - year;
  return y - (now.getUTCMonth()+1 < month || (now.getUTCMonth()+1 === month && now.getUTCDate() < day) ? 1 : 0);
}

// Human-facing formatting only. Exact quantities and timestamps remain in the
// source, exported document and exact-value preview. Never round a threshold
// or a small nonzero value to zero; mark an approximation explicitly.
const localeFor=lang=>lang==="fr"?"fr-CA":"en-CA";
export function formatDisplayDate(value,lang="en") {
  if(typeof value!=="string")return value;
  return value.split(" – ").map(part=>{
    const m=/^(\d{4})-(\d{2})-(\d{2})(T(\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)(Z|[+-]\d{2}:\d{2}))?$/.exec(part);
    if(!m)return part; // Partial dates and source free text are retained.
    const date=new Date(part.slice(0,10)+"T00:00:00Z");
    if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==part.slice(0,10))return part;
    const day=new Intl.DateTimeFormat(localeFor(lang),{year:"numeric",month:"short",day:"numeric",timeZone:"UTC"}).format(date);
    return m[4]?day+" · "+m[5]+" "+(m[6]==="Z"?"UTC":"UTC"+m[6]):day;
  }).join(" – ");
}
function quantityText(q,lang,readable=false) {
  if (q?.value == null) return "";
  let value=String(q.value);
  if(readable&&typeof q.value==="number"&&Number.isFinite(q.value)&&!q.comparator&&Math.abs(q.value)>=0.01&&Math.abs(q.value)<1e12) {
    const rounded=Number(q.value.toFixed(2));
    if(rounded!==q.value)value="≈ "+new Intl.NumberFormat(localeFor(lang),{maximumFractionDigits:2,useGrouping:false}).format(rounded);
  }
  return [q.comparator, value, q.unit || q.code].filter(Boolean).join(" ");
}

export function valueText(resource,{lang="en",readable=false}={}) {
  const quantity=q=>quantityText(q,lang,readable);
  const date=v=>readable?formatDisplayDate(v,lang):v;
  if (resource.valueQuantity?.value != null) return quantity(resource.valueQuantity);
  if (resource.valueCodeableConcept) return codeText(resource.valueCodeableConcept);
  if (resource.valueString != null) return String(resource.valueString);
  if (typeof resource.valueBoolean === "boolean") return String(resource.valueBoolean);
  if (resource.valueInteger != null) return String(resource.valueInteger);
  if (resource.valueRange) return [quantity(resource.valueRange.low), quantity(resource.valueRange.high)].filter(Boolean).join(" – ");
  if (resource.valueRatio) return [quantity(resource.valueRatio.numerator), quantity(resource.valueRatio.denominator)].filter(Boolean).join(" / ");
  if (resource.valueDateTime) return date(resource.valueDateTime);
  if (resource.valueTime) return resource.valueTime;
  if (resource.valuePeriod) return date(periodText(resource.valuePeriod));
  return "";
}

function periodText(period) {
  return [period?.start, period?.end].filter(Boolean).join(" – ");
}

export function dateText(resource) {
  // Resource-specific dates first; meta.lastUpdated is not a date of care.
  switch (resource.resourceType) {
    case "Condition":
      if (isRecordedPastPregnancy(resource)) return resource.onsetDateTime+" – "+resource.abatementDateTime;
      return resource.onsetDateTime || periodText(resource.onsetPeriod) || resource.recordedDate || "";
    case "AllergyIntolerance":
      return resource.recordedDate || resource.onsetDateTime || periodText(resource.onsetPeriod) || "";
    case "MedicationRequest":
      return resource.authoredOn || "";
    case "Immunization":
      return resource.occurrenceDateTime || resource.occurrenceString || "";
    case "Observation":
      return resource.effectiveDateTime || resource.effectiveInstant || periodText(resource.effectivePeriod) || resource.issued || "";
    default: return "";
  }
}

export function recordStatus(resource) {
  return [
    codeText(resource.clinicalStatus),
    codeText(resource.verificationStatus),
    resource.status
  ].filter(Boolean).join(" / ");
}

// The demo vocabulary is translated explicitly, never by changing FHIR
// codes or source text. Unrecognized/imported labels retain their wording.
export const frenchDemoLabels={
 // Stage 16: exact labels observed in the fictional SMART export (22 Dec).
 // Human-readable translations, not asserted official terminology designations.
 "Hydrocortisone 10 MG/ML Topical Cream":"Hydrocortisone 10 mg/mL, crème topique",
 "Acetaminophen 325 MG Oral Tablet":"Acétaminophène 325 mg, comprimé oral",
 "1 ML medroxyprogesterone acetate 150 MG/ML Injection":"Acétate de médroxyprogestérone 150 mg/mL, injection de 1 mL",
 "Loratadine 10 MG Oral Tablet":"Loratadine 10 mg, comprimé oral",
 "NDA020800 0.3 ML Epinephrine 1 MG/ML Auto-Injector":"NDA020800 Épinéphrine 1 mg/mL, auto-injecteur de 0,3 mL",
 "Influenza, seasonal, injectable, preservative free":"Vaccin contre la grippe saisonnière, injectable, sans conservateur",
 "Td (adult) preservative free":"Vaccin tétanos-diphtérie (adulte), sans conservateur",
 "meningococcal MCV4P":"Vaccin méningococcique MCV4P",
 "Body Mass Index":"Indice de masse corporelle (IMC)",
 "Blood Pressure":"Pression artérielle",
 "Tobacco smoking status NHIS":"Statut tabagique (NHIS)",
 "Never smoker":"N’a jamais fumé",
 "Latex IgE Ab in Serum":"IgE spécifiques du latex dans le sérum",
 "American house dust mite IgE Ab in Serum":"IgE spécifiques de l’acarien de poussière domestique américain dans le sérum",
 "Cat dander IgE Ab in Serum":"IgE spécifiques des squames de chat dans le sérum",
 "Cladosporium herbarum IgE Ab in Serum":"IgE spécifiques de Cladosporium herbarum dans le sérum",
 "Codfish IgE Ab in Serum":"IgE spécifiques de la morue dans le sérum",
 "Common Ragweed IgE Ab in Serum":"IgE spécifiques de l’ambroisie commune dans le sérum",
 "Cow milk IgE Ab in Serum":"IgE spécifiques du lait de vache dans le sérum",
 "Egg white IgE Ab in Serum":"IgE spécifiques du blanc d’œuf dans le sérum",
 "Honey bee IgE Ab in Serum":"IgE spécifiques de l’abeille domestique dans le sérum",
 "Peanut IgE Ab in Serum":"IgE spécifiques de l’arachide dans le sérum",
 "Shrimp IgE Ab in Serum":"IgE spécifiques de la crevette dans le sérum",
 "Soybean IgE Ab in Serum":"IgE spécifiques du soja dans le sérum",
 "Walnut IgE Ab in Serum":"IgE spécifiques de la noix dans le sérum",
 "Wheat IgE Ab in Serum":"IgE spécifiques du blé dans le sérum",
 "White oak IgE Ab in Serum":"IgE spécifiques du chêne blanc dans le sérum",
 "Erythrocyte distribution width [Entitic volume] by Automated count":"Largeur de distribution du volume des érythrocytes (numération automatisée)",
 "Erythrocytes [#/volume] in Blood by Automated count":"Numération des érythrocytes dans le sang (automatisée)",
 "Hematocrit [Volume Fraction] of Blood by Automated count":"Hématocrite sanguin (numération automatisée)",
 "Hemoglobin [Mass/volume] in Blood":"Concentration massique d’hémoglobine dans le sang",
 "Leukocytes [#/volume] in Blood by Automated count":"Numération des leucocytes dans le sang (automatisée)",
 "MCH [Entitic mass] by Automated count":"Teneur corpusculaire moyenne en hémoglobine (TCMH), numération automatisée",
 "MCHC [Mass/volume] by Automated count":"Concentration corpusculaire moyenne en hémoglobine (CCMH), numération automatisée",
 "MCV [Entitic volume] by Automated count":"Volume globulaire moyen (VGM), numération automatisée",
 "Platelet distribution width [Entitic volume] in Blood by Automated count":"Largeur de distribution du volume plaquettaire dans le sang (numération automatisée)",
 "Platelet mean volume [Entitic volume] in Blood by Automated count":"Volume plaquettaire moyen dans le sang (numération automatisée)",
 "Platelets [#/volume] in Blood by Automated count":"Numération des plaquettes dans le sang (automatisée)",
 "Percentage area affected by eczema Head and Neck":"Pourcentage de la surface de la tête et du cou atteinte par l’eczéma",
 "Percentage area affected by eczema Lower extremitiy - bilateral":"Pourcentage de la surface des membres inférieurs atteinte par l’eczéma (bilatéral)",
 "Percentage area affected by eczema Upper extremitiy - bilateral":"Pourcentage de la surface des membres supérieurs atteinte par l’eczéma (bilatéral)",
 "Percentage area affected by eczema Trunk":"Pourcentage de la surface du tronc atteinte par l’eczéma",
 "exam":"Examen","survey":"Questionnaire",

 // Exact labels observed in the sandbox or known demo vocabulary. Do not
 // translate by substring (e.g. a negated diagnosis is not the diagnosis).
 "Normal pregnancy":"Grossesse normale","Contact dermatitis":"Dermatite de contact",
 "Acute bronchitis":"Bronchite aiguë","Acute bronchitis (disorder)":"Bronchite aiguë (affection)",
 "Pain severity - 0-10 verbal numeric rating [Score] - Reported":"Intensité de la douleur – échelle numérique verbale de 0 à 10 – déclarée",
 "Fictional prenatal vitamin":"Vitamine prénatale fictive","Unknown":"Inconnu","Performer information unavailable in this export":"Information sur l’intervenant indisponible dans cet export","History of anemia":"Antécédent d’anémie","Penicillin":"Pénicilline","Prenatal vitamin":"Vitamine prénatale",
 "Blood pressure panel":"Tension artérielle","Systolic blood pressure":"Pression systolique","Diastolic blood pressure":"Pression diastolique",
 "Body height":"Taille","Body weight":"Poids","HDL cholesterol":"Cholestérol HDL","LDL cholesterol":"Cholestérol LDL",
 "Not available":"Non disponible","Pregnancy status":"Statut de grossesse","Pregnant":"Grossesse en cours",
 "Gestational age":"Âge gestationnel","Estimated due date":"Date prévue d’accouchement","Pregnancy trimester":"Trimestre de grossesse","Second trimester":"Deuxième trimestre",
 "Number of pregnancies":"Nombre de grossesses (grossesse actuelle incluse)","Parity":"Parité","Previous pregnancy":"Grossesse précédente","Vaginal birth at term in 2024":"Accouchement vaginal à terme en 2024",
 "Prenatal visit summary":"Résumé de la consultation prénatale","Routine prenatal follow-up documented":"Suivi prénatal documenté",
 "Obstetric ultrasound summary":"Résumé de l’échographie obstétricale","Single intrauterine fetus; anatomy survey documented":"Fœtus unique intra-utérin ; examen anatomique documenté",
 "Fetal Heart rate":"Fréquence cardiaque fœtale","Hemoglobin":"Hémoglobine","ABO and Rh group":"Groupe sanguin ABO et Rhésus","O positive":"O positif","Tdap":"Vaccin tétanos, diphtérie et coqueluche (Tdap)","Hep B, adult":"Vaccin contre l’hépatite B (adulte)"
};
export const frenchStatuses={active:"actif",resolved:"résolu",confirmed:"confirmé",final:"final",completed:"terminé",stopped:"arrêté",inactive:"inactif",remission:"en rémission",preliminary:"préliminaire",amended:"modifié",corrected:"corrigé","entered-in-error":"saisi par erreur","on-hold":"en attente",unknown:"inconnu",refuted:"réfuté",unconfirmed:"non confirmé",provisional:"provisoire",differential:"diagnostic différentiel","not-done":"non effectué",cancelled:"annulé"};
const normalizedLabel = value => value.trim().replace(/\s+/g," ").toLowerCase();
const frLabels = new Map(Object.entries(frenchDemoLabels).map(([name,fr])=>[normalizedLabel(name),fr]));
const frStatuses = new Map(Object.entries(frenchStatuses));
export function frenchClinicalLabel(value) {
  if(typeof value!=="string")return value;
  return frLabels.get(normalizedLabel(value))??frStatuses.get(normalizedLabel(value))??value;
}
export function describe(resource, t, {lang="en",source="",readable=false}={}) {
  const local=lang==="fr";
  const label=v=>local?frenchClinicalLabel(v):v;
  const formatValue=r=>{
    const value=valueText(r,{lang,readable});
    // Translate only the explicitly recorded exact day quantity, without re-dating it.
    if(r.code?.coding?.some(c=>c.system==="http://loinc.org"&&c.code==="11884-4")&&r.valueQuantity?.system==="http://unitsofmeasure.org"&&r.valueQuantity.code==="d"&&!r.valueQuantity.comparator&&Number.isInteger(r.valueQuantity.value)&&r.valueQuantity.value>=0){
      const n=r.valueQuantity.value,w=Math.floor(n/7),d=n%7;
      return lang==="fr"?w+" sem. + "+d+" j":w+" weeks + "+d+" days";
    }
    if(local&&r.valueQuantity?.unit==="beats/min")return value.replace("beats/min","batt./min");
    if(local&&r.valueQuantity?.unit==="days")return value.replace(/ days$/," jours");
    return label(value);
  };
  const unnamed = t("unnamed");
  let name;
  switch (resource.resourceType) {
    case "MedicationRequest":
      name = codeText(resource.medicationCodeableConcept) || resource.medicationReference?.display || t("medicationUnknown");
      break;
    case "Immunization":
      name = codeText(resource.vaccineCode) || unnamed;
      break;
    default:
      name = codeText(resource.code) || unnamed;
  }
  if (resource.resourceType === "Observation") {
    const values = [];
    const single = formatValue(resource);
    if (single) values.push(single);
    else if (resource.dataAbsentReason) values.push(t("missingValue") + " (" + (label(codeText(resource.dataAbsentReason)) || t("unknown")) + ")");
    for (const component of resource.component || []) {
      const value = formatValue(component) || t("missingValue");
      const reason = !valueText(component) && component.dataAbsentReason ? " (" + (label(codeText(component.dataAbsentReason)) || t("unknown")) + ")" : "";
      values.push((label(codeText(component.code)) || unnamed) + ": " + value + reason);
    }
    name = label(name) + ": " + (values.length ? values.join("; ") : t("missingValue"));
  }
  else name=lang==="fr"&&isRecordedPastPregnancy(resource)?"Grossesse antérieure (grossesse normale)":label(name);
  const status=recordStatus(resource);
  return { name, date: readable?formatDisplayDate(dateText(resource),lang):dateText(resource), status:lang==="fr"?status.split(" / ").map(x=>frenchClinicalLabel(x)).join(" / "):status };
}
