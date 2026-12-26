import {verifyDocument} from "./document.mjs";
// SMART Health Links v1 training implementation. Native Web Crypto; no plaintext upload.
const enc=new TextEncoder(), dec=new TextDecoder("utf-8",{fatal:true});
export const COURSE_API="https://api.vaxx.link/api/shl";
export const COURSE_VIEWER="https://viewer.tcpdev.org/shlink.html";
export const CONTENT_TYPE="application/fhir+json";
export function base64url(bytes) {
 let binary="";for(const n of bytes)binary+=String.fromCharCode(n);
 return btoa(binary).replace(/=+$/g,"").replace(/\+/g,"-").replace(/\//g,"_");
}
export function fromBase64url(value){
 if(typeof value!=="string"||!/^[A-Za-z0-9_-]*$/.test(value)||value.length%4===1)throw Error("invalidEncoding");
 return Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(value.length/4)*4,"=")),c=>c.charCodeAt(0));
}
export async function encryptSnapshot(snapshot){
 if(typeof snapshot!=="string"||!snapshot.length||enc.encode(snapshot).length>1024*1024)throw Error("invalidDocument");
 const value=JSON.parse(snapshot);
 verifyDocument(value);
 const key=crypto.getRandomValues(new Uint8Array(32)),iv=crypto.getRandomValues(new Uint8Array(12));
 const header=base64url(enc.encode(JSON.stringify({alg:"dir",enc:"A256GCM",cty:CONTENT_TYPE})));
 const ck=await crypto.subtle.importKey("raw",key,{name:"AES-GCM"},false,["encrypt"]);
 const sealed=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode(header),tagLength:128},ck,enc.encode(snapshot)));
 const jwe=[header,"",base64url(iv),base64url(sealed.slice(0,-16)),base64url(sealed.slice(-16))].join(".");
 return {key:base64url(key),jwe};
}
export async function decryptSnapshot(jwe,key){
 const parts=String(jwe).split(".");
 if(parts.length!==5||parts[1]!=="")throw Error("invalidJWE");
 const header=JSON.parse(dec.decode(fromBase64url(parts[0])));
 if(header.alg!=="dir"||header.enc!=="A256GCM"||header.cty!==CONTENT_TYPE||header.zip)throw Error("unsupportedJWE");
 const raw=fromBase64url(key),iv=fromBase64url(parts[2]),ct=fromBase64url(parts[3]),tag=fromBase64url(parts[4]);
 if(raw.length!==32||iv.length!==12||tag.length!==16)throw Error("invalidJWE");
 const sealed=new Uint8Array(ct.length+tag.length);sealed.set(ct);sealed.set(tag,ct.length);
 const ck=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["decrypt"]);
 return dec.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv,additionalData:enc.encode(parts[0]),tagLength:128},ck,sealed));
}
const loopback=u=>u.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(u.hostname);
function validUrl(str,allowLocal){
 const u=new URL(str);if((u.protocol!=="https:"&&!(allowLocal&&loopback(u)))||u.username||u.password||u.hash||str.length>128)throw Error("invalidManifest");
 return u;
}
export function encodeLink({url,key,exp,flag,label},allowLocal=false){
 validUrl(url,allowLocal);if(typeof key!=="string"||key.length!==43||fromBase64url(key).length!==32)throw Error("invalidKey");
 if(exp!==undefined&&(!Number.isSafeInteger(exp)||exp<=0))throw Error("invalidExpiry");
 if(flag!==undefined&&!["P","L","LP","U","LU"].includes(flag))throw Error("unsupportedFlag");
 if(typeof label!=="string"||label.length>80)throw Error("invalidLabel");
 const payload={url,key,...(exp?{exp}:{}),...(flag?{flag}:{}),label};
 return "shlink:/"+base64url(enc.encode(JSON.stringify(payload)));
}
export function decodeLink(link,allowLocal=false){
 const bare=String(link).includes("#shlink:/")?String(link).split("#").at(-1):String(link);
 if(!bare.startsWith("shlink:/")||bare.length>4096)throw Error("invalidLink");
 const payload=JSON.parse(dec.decode(fromBase64url(bare.slice(8))));
 encodeLink({...payload,label:payload.label||""},allowLocal);
 if(payload.v!==undefined&&payload.v!==1)throw Error("unsupportedVersion");
 return payload;
}
async function checked(response){if(!response.ok)throw Error("requestFailed");return response;}
const req=(fetcher,url,options)=>fetcher(url,{...options,cache:"no-store",redirect:"error",credentials:"omit",referrerPolicy:"no-referrer"});
export async function createSharedLink(snapshot,{mode="local",api,viewer,ttlSeconds=3600,passcode="",confirmed=false,label="MamaSure fictional demonstration",fetcher=fetch}={}){
 if(!confirmed)throw Error("confirmationRequired");
 if(!["local","hosted","course"].includes(mode))throw Error("invalidMode");
 if(mode==="course"&&(api!==COURSE_API||viewer!==COURSE_VIEWER||passcode))throw Error("unsupportedCourseControls");
 const endpoint=new URL(api);
 if(mode==="local"&&!loopback(endpoint))throw Error("localOnly");
 if(mode==="hosted"&&(endpoint.protocol!=="https:"||endpoint.pathname!=="/api/shl"||endpoint.username||endpoint.password||endpoint.search||endpoint.hash))throw Error("invalidHostedEndpoint");
 const protectedMode=mode!=="course";
 if(protectedMode&&(!Number.isInteger(ttlSeconds)||ttlSeconds<60||ttlSeconds>86400||typeof passcode!=="string"||passcode.length>64||passcode.length<6))throw Error("invalidControls");
 const {key,jwe}=await encryptSnapshot(snapshot);
 const created=await checked(await req(fetcher,api,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(protectedMode?{ttlSeconds,passcode}: {})}));
 const data=await created.json();
 if(typeof data.id!=="string"||!/^[A-Za-z0-9_-]{16,100}$/.test(data.id)||typeof data.managementToken!=="string"||!data.managementToken.length)throw Error("invalidServerResponse");
 const url=api+"/"+encodeURIComponent(data.id);
 const local=mode==="local";
 if(protectedMode&&(!Number.isSafeInteger(data.exp)||data.exp<=Math.floor(Date.now()/1000)||data.passcodeRequired!==Boolean(passcode)))throw Error("invalidServerControls");
 const link=encodeLink({url,key,label,...(protectedMode?{exp:data.exp,...(passcode?{flag:"P"}:{})}:{})},local);
 // Do not send the key, plaintext, recipient, or link in management/upload requests.
 await checked(await req(fetcher,url+"/file",{method:"POST",headers:{"content-type":CONTENT_TYPE,authorization:"Bearer "+data.managementToken},body:jwe}));
 return {mode,link,viewerUrl:viewer+"#"+link,manifestUrl:url,...(protectedMode?{expires:data.exp,passcodeRequired:Boolean(passcode),managementToken:data.managementToken}:{})};
}
export async function revokeSharedLink(result,fetcher=fetch){
 if(!["local","hosted"].includes(result?.mode)||!result.managementToken)throw Error("unsupportedRevocation");
 await checked(await req(fetcher,result.manifestUrl,{method:"DELETE",headers:{authorization:"Bearer "+result.managementToken}}));
}
export async function receiveLocalLink(link,{recipient,passcode="",origin,hostedOrigin="",fetcher=fetch}={}){
 if(typeof recipient!=="string"||!recipient.trim()||recipient.length>120)throw Error("recipientRequired");
 const payload=decodeLink(link,true),u=validUrl(payload.url,true);
 // A dedicated localhost-only receiver cannot be used as an arbitrary network proxy.
 if(!((loopback(u)&&u.origin===origin)||(u.protocol==="https:"&&hostedOrigin&&u.origin===hostedOrigin))||!/^\/api\/shl\/[A-Za-z0-9_-]{43}$/.test(u.pathname)||u.search||payload.flag?.includes("U"))throw Error("notLocalLink");
 const response=await req(fetcher,payload.url,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({recipient,...(payload.flag?.includes("P")?{passcode}:{})})});
 if(response.status===401){const body=await response.json();const e=Error("incorrectPasscode");e.remainingAttempts=body.remainingAttempts;throw e;}
 if(response.status===404)throw Error("inactiveLink");
 await checked(response);
 const manifest=await response.json(),file=manifest.files?.[0];
 if(manifest.files?.length!==1||!file?.embedded||!file.contentType?.startsWith(CONTENT_TYPE))throw Error("invalidManifest");
 const plaintext=await decryptSnapshot(file.embedded,payload.key);
 const bundle=JSON.parse(plaintext);verifyDocument(bundle);
 return {plaintext,bundle};
}
