import {verifyDocument} from "./document.mjs";
import {documentPatient} from "./identity.mjs";
import {formatName} from "./record.mjs";
// Only the approved FHIR document is the input: never the live record, QR,
// receiver form, passcode or link. This is a readable narrative, not a FHIR
// profile validator or a substitute for the full structured JSON.
const entities={amp:"&",lt:"<",gt:">",quot:'"',apos:"'"};
function paragraphText(value){
  return value.replace(/&(amp|lt|gt|quot|apos);/g,(_,key)=>entities[key]);
}
// MamaSure generates an XHTML div of escaped paragraphs in document.mjs.
// Parse that deliberately narrow format, not arbitrary received markup.
export function narrativeLines(div){
  if(typeof div!=="string")throw Error("Narrative unavailable");
  const m=div.match(/^<div\s+xmlns="http:\/\/www\.w3\.org\/1999\/xhtml"(?:\s+(?:xml:)?lang="(?:en|fr)")*\s*>([\s\S]*)<\/div>$/);
  if(!m)throw Error("Unsupported narrative");
  const result=[];let end=0;
  for(const p of m[1].matchAll(/<p>([^<]*)<\/p>/g)){
    if(m[1].slice(end,p.index).trim())throw Error("Unsupported narrative");
    if(/&(?!amp;|lt;|gt;|quot;|apos;)/.test(p[1]))throw Error("Unsupported entity");
    result.push(paragraphText(p[1]));end=p.index+p[0].length;
  }
  if(!result.length||m[1].slice(end).trim())throw Error("Unsupported narrative");
  return result;
}
export function pdfPresentation(bundle){
  verifyDocument(bundle);
  const {patient,sourceId}=documentPatient(bundle);
  const c=bundle?.entry?.[0]?.resource;
  if(bundle?.resourceType!=="Bundle"||bundle.type!=="document"||c?.resourceType!=="Composition"||!c.title)throw Error("Invalid document");
  if(!Array.isArray(c.section)||!c.section.length)throw Error("Missing sections");
  const lang=bundle.language==="fr"?"fr":"en",name=formatName(patient);
  const summary=narrativeLines(c.text?.div);
  const nameLine=(lang==="fr"?"Patiente":"Patient")+": "+(name||(lang==="fr"?"Non renseigné":"Not recorded"));
  const birthLine=(lang==="fr"?"Date de naissance":"Date of birth")+": "+(patient.birthDate||(lang==="fr"?"Non renseigné":"Not recorded"));
  if(!summary.includes(nameLine)||!summary.includes(birthLine))throw Error("patientMismatch");
  return {patientName:name,sourceId,documentId:bundle.id,lang:bundle.language==="fr"?"fr":"en",title:c.title,date:c.date||bundle.timestamp||"",summary,
    sections:c.section.map(s=>({title:s.title||"",lines:narrativeLines(s.text?.div)}))};
}
export function documentFilename(bundle,extension){
  const data=pdfPresentation(bundle);
  if(!["pdf","json"].includes(extension))throw Error("invalidFormat");
  const safe=value=>String(value||"").normalize("NFKD").replace(/\p{M}/gu,"").replace(/[^A-Za-z0-9.-]+/g,"-").replace(/^[.\-]+|[.\-]+$/g,"").slice(0,70)||"patient";
  const date=safe(data.date.replace(/[:.]/g,"-"));
  return ["MamaSure",safe(data.patientName),safe(data.sourceId),data.lang,date,safe(data.documentId)].join("_")+"."+extension;
}
const color={ink:[.263,.133,.22],accent:[.722,.129,.451],muted:[.388,.282,.357],lavender:[.953,.929,.976],line:[.89,.835,.886]};
const L={en:{edition:"HL7 Edition",created:"Document prepared",footer:"Fictional data only • Not for clinical care",page:"Page",continuation:"(continued)"},fr:{edition:"Édition HL7",created:"Document préparé",footer:"Données fictives uniquement • Ne pas utiliser pour les soins",page:"Page",continuation:"(suite)"}};
function wrapped(text,font,size,width){
  const lines=[];
  for(const paragraph of String(text).replace(/\r\n?/g,"\n").split("\n")){
    const words=paragraph.split(/\s+/).filter(Boolean);
    let line="";
    for(const word of words){
      if(font.widthOfTextAtSize(line?line+" "+word:word,size)<=width){line=line?line+" "+word:word;continue;}
      if(line){lines.push(line);line="";}
      for(const ch of word){
        if(line&&font.widthOfTextAtSize(line+ch,size)>width){lines.push(line);line="";}
        line+=ch;
      }
    }
    lines.push(line);
  }
  return lines;
}
export async function makeDocumentPdf(bundle){
  const data=pdfPresentation(bundle),labels=L[data.lang];
  const {PDFDocument,StandardFonts,rgb}=await import("./vendor/pdf/pdf-lib.mjs");
  const doc=await PDFDocument.create(),regular=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
  const allowed=new Set(regular.getCharacterSet()),boldAllowed=new Set(bold.getCharacterSet());
  for(const v of [data.title,data.date,data.patientName,data.sourceId,data.documentId,...data.summary,...data.sections.flatMap(s=>[s.title,...s.lines]),...Object.values(labels)]){
    for(const c of String(v))if(!/[\r\n\t]/.test(c)&&(!allowed.has(c.codePointAt(0))||!boldAllowed.has(c.codePointAt(0)))){
      const error=Error("PDF font does not support a document character");error.code="pdfFont";throw error;
    }
  }
  doc.setTitle(data.title+" | "+data.patientName);doc.setAuthor("MamaSure");doc.setSubject(labels.footer);doc.setLanguage(data.lang);
  const W=612,H=792,M=36,R=W-M,BOTTOM=63,bodySize=11,leading=15;
  const C=k=>rgb(...color[k]);
  let page,y,sectionTitle="";
  function newPage(continued=false){
    page=doc.addPage([W,H]);
    page.drawRectangle({x:0,y:H-7,width:W,height:7,color:C("accent")});
    page.drawText("MamaSure",{x:M,y:H-35,size:16,font:bold,color:C("accent")});
    page.drawText(labels.edition,{x:R-regular.widthOfTextAtSize(labels.edition,9.5),y:H-34,size:9.5,font:regular,color:C("muted")});
    page.drawLine({start:{x:M,y:H-45},end:{x:R,y:H-45},thickness:.8,color:C("line")});
    y=H-58;
    const identityRows=wrapped(data.patientName+" · "+data.sourceId,regular,9,W-2*M);
    for(const row of identityRows){page.drawText(row,{x:M,y:y-9,size:9,font:regular,color:C("muted")});y-=12;}
    y-=7;
    if(continued&&sectionTitle){const rows=wrapped(sectionTitle+" "+labels.continuation,bold,12,W-2*M-16);
      for(const line of rows){page.drawText(line,{x:M+8,y:y-12,size:12,font:bold,color:C("ink")});y-=15;}y-=8;}
  }
  function ensure(height){if(y-height<BOTTOM)newPage(Boolean(sectionTitle));}
  function write(text,{font=regular,size=bodySize,lh=leading,gap=5,x=M,width=W-2*M,ink="ink"}={}){
    const lines=wrapped(text,font,size,width);
    // Keep a clinical entry together whenever it fits comfortably on a page.
    // Very long free text still flows safely line-by-line across pages.
    if(lines.length*lh<=H-180)ensure(lines.length*lh);
    for(const line of lines){
      ensure(lh);if(line)page.drawText(line,{x,y:y-size,font,size,color:C(ink)});y-=lh;
    }y-=gap;
  }
  newPage();
  write(data.title,{font:bold,size:19,lh:24,gap:9});
  if(data.date)write(labels.created+": "+data.date,{size:9.5,lh:13,gap:8,ink:"muted"});
  for(const line of data.summary)write(line,{gap:5});
  y-=8;
  for(const section of data.sections){
    sectionTitle="";
    const rows=wrapped(section.title,bold,12,W-2*M-16),height=rows.length*16+14;
    ensure(height+leading+6);
    page.drawRectangle({x:M,y:y-height,width:W-2*M,height,color:C("lavender")});
    let headerY=y-6;
    for(const line of rows){page.drawText(line,{x:M+8,y:headerY-12,size:12,font:bold,color:C("ink")});headerY-=16;}
    y-=height+6;sectionTitle=section.title;
    for(const line of section.lines)write(line,{gap:4});
    y-=6;sectionTitle="";
  }
  const pages=doc.getPages();
  pages.forEach((p,i)=>{
    p.drawLine({start:{x:M,y:46},end:{x:R,y:46},thickness:.8,color:C("line")});
    p.drawText(labels.footer,{x:M,y:30,size:8.5,font:regular,color:C("muted")});
    const n=labels.page+" "+(i+1)+" / "+pages.length;p.drawText(n,{x:R-regular.widthOfTextAtSize(n,8.5),y:30,size:8.5,font:regular,color:C("muted")});
  });
  return doc.save({useObjectStreams:false});
}
export function downloadPdfBytes(bytes,filename){
  const url=URL.createObjectURL(new Blob([bytes],{type:"application/pdf"})),a=document.createElement("a");
  a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
// For characters outside the built-in PDF font, use the browser's Unicode
// shaping/print engine on an isolated iframe containing ONLY the narrative.
// The user chooses Save as PDF in the print dialog; no page URL or link input.
export function printDocumentFallback(bundle){
  const data=pdfPresentation(bundle),labels=L[data.lang];
  const frame=document.createElement("iframe");
  frame.setAttribute("title","PDF");frame.style.cssText="position:fixed;left:-10000px;width:1px;height:1px;border:0";
  document.body.append(frame);
  try{
    const d=frame.contentDocument,w=frame.contentWindow;
    if(!d?.body||!w)throw Error("Print unavailable");
    d.documentElement.lang=data.lang;d.title=documentFilename(bundle,"pdf").replace(/\.pdf$/,"");
    const style=d.createElement("style");style.textContent="@page{margin:15mm}body{font:11pt/1.5 Arial,sans-serif;color:#432238}h1{font-size:19pt;line-height:1.2}h2{font-size:13pt;background:#F3EDF9;padding:7pt;break-after:avoid}p{margin:0 0 7pt;overflow-wrap:anywhere}header{font-weight:bold;color:#B82173;border-bottom:1px solid #D8C9EE;padding-bottom:7pt}footer{font-size:9pt;border-top:1px solid #D8C9EE;padding-top:5pt}";
    d.head.append(style);
    const add=(tag,txt)=>{const el=d.createElement(tag);el.textContent=txt;d.body.append(el);};
    add("header","MamaSure · "+labels.edition);add("h1",data.title);
    if(data.date)add("p",labels.created+": "+data.date);
    for(const line of data.summary)add("p",line);
    for(const s of data.sections){add("h2",s.title);for(const line of s.lines)add("p",line);}
    add("footer",labels.footer);w.addEventListener("afterprint",()=>frame.remove(),{once:true});w.focus();w.print();
    // Chromium's print() blocks until the dialog closes; leave a short grace
    // period for browsers that dispatch afterprint asynchronously.
    setTimeout(()=>frame.remove(),60000);
  }catch(e){frame.remove();throw e;}
}
