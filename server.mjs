// Local loopback-only, volatile SHL demo server. Not production or internet hosting.
import {createServer} from "node:http";
import {randomBytes,scryptSync,timingSafeEqual,createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import path from "node:path";
const root=path.dirname(fileURLToPath(import.meta.url));
const token=()=>randomBytes(32).toString("base64url");
const hash=s=>createHash("sha256").update(s).digest();
const json=(res,status,value)=>{res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});res.end(JSON.stringify(value));};
const mime={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".json":"application/json; charset=utf-8"};
const idPattern="[A-Za-z0-9_-]{43}";
const pathRx=new RegExp("^/api/shl/("+idPattern+")(?:/(file))?$");
const ticketRx=new RegExp("^/api/shl/file/("+idPattern+")$");
const limit=2*1024*1024;
async function body(req,max=limit){
 const chunks=[];let size=0;
 for await(const x of req){size+=x.length;if(size>max)throw Error("tooLarge");chunks.push(x);}
 return Buffer.concat(chunks).toString("utf8");
}
function isJwe(jwe){
 try{const a=jwe.split(".");if(a.length!==5||a[1]!==""||a.some(x=>!/^[A-Za-z0-9_-]*$/.test(x))||!a[3])return false;
 const h=JSON.parse(Buffer.from(a[0],"base64url").toString("utf8"));return h.alg==="dir"&&h.enc==="A256GCM"&&h.cty==="application/fhir+json"&&!h.zip&&Buffer.from(a[2],"base64url").length===12&&Buffer.from(a[4],"base64url").length===16;
 }catch{return false;}
}
export function createDemoServer({clock=()=>Date.now()}={}){
 const links=new Map(),tickets=new Map();
 function purge(){
  const n=clock();for(const [id,row] of links)if(row.expires*1000<=n)links.delete(id);
  for(const [id,row] of tickets)if(row.exp<=n||!links.has(row.link))tickets.delete(id);
 }
 function authorized(req,row){
  const value=req.headers.authorization||"";
  return value.startsWith("Bearer ")&&timingSafeEqual(hash(value.slice(7)),row.managementHash);
 }
 const server=createServer(async(req,res)=>{
  try{
   purge();
   const host=req.headers.host||"";
   if(!/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/.test(host))return json(res,403,{error:"local only"});
   const origin="http://"+host;
   if(req.headers.origin&&req.headers.origin!==origin)return json(res,403,{error:"origin denied"});
   const url=new URL(req.url,origin),pathname=url.pathname;
   if(pathname==="/api/shl/health"&&req.method==="GET")return json(res,200,{mode:"mamasure-local-demo",passcode:true,expires:true,revoke:true});
   if(pathname==="/api/shl"&&req.method==="POST"){
    if(links.size>=50)return json(res,429,{error:"demo limit"});
    const input=JSON.parse(await body(req,4096));
    const ttl=input.ttlSeconds,pass=input.passcode;
    if(!Number.isInteger(ttl)||ttl<60||ttl>86400||typeof pass!=="string"||pass.length>64||(pass&&pass.length<6))return json(res,400,{error:"invalid controls"});
    purge();if(links.size>=50)return json(res,429,{error:"demo limit"});
    const id=token(),managementToken=token(),salt=randomBytes(16),expires=Math.floor(clock()/1000)+ttl;
    links.set(id,{managementHash:hash(managementToken),expires,salt,passHash:pass?scryptSync(pass,salt,32):null,remainingAttempts:5,jwe:null});
    return json(res,201,{id,managementToken,exp:expires,passcodeRequired:Boolean(pass)});
   }
   const ticket=pathname.match(ticketRx);
   if(ticket&&req.method==="GET"){
    const f=tickets.get(ticket[1]),row=f&&links.get(f.link);
    if(!f||!row||f.exp<=clock()||!row.jwe)return json(res,404,{error:"inactive"});
    tickets.delete(ticket[1]);res.writeHead(200,{"Content-Type":"application/jose","Cache-Control":"no-store"});return res.end(row.jwe);
   }
   const route=pathname.match(pathRx);
   if(route){
    const [_,id,optionalFile]=route;let row=links.get(id);
    if(!row)return json(res,404,{error:"inactive"});
    if(req.method==="POST"&&optionalFile==="file"){
     if(!authorized(req,row))return json(res,401,{error:"management token required"});
     const jwe=await body(req);
     row=links.get(id);if(!row||row.expires*1000<=clock())return json(res,404,{error:"inactive"});
     if(!isJwe(jwe)||row.jwe)return json(res,400,{error:"invalid or already uploaded"});
     row.jwe=jwe;row.lastUpdated=new Date(clock()).toISOString();return json(res,201,{ok:true});
    }
    if(!optionalFile&&req.method==="DELETE"){
     if(!authorized(req,row))return json(res,401,{error:"management token required"});
     links.delete(id);purge();return json(res,200,{revoked:true});
    }
    if(!optionalFile&&req.method==="POST"){
     const input=JSON.parse(await body(req,4096));
     row=links.get(id);if(!row||!row.jwe||row.expires*1000<=clock())return json(res,404,{error:"inactive"});
     if(typeof input.recipient!=="string"||!input.recipient.trim()||input.recipient.length>120)return json(res,400,{error:"recipient required"});
     if(row.passHash){
      const ok=typeof input.passcode==="string"&&input.passcode.length<=64&&timingSafeEqual(scryptSync(input.passcode,row.salt,32),row.passHash);
      if(!ok){const remainingAttempts=--row.remainingAttempts;if(remainingAttempts<=0){links.delete(id);purge();}return json(res,401,{remainingAttempts});}
     }
     const file={contentType:"application/fhir+json;fhirVersion=4.0.1",lastUpdated:row.lastUpdated};
     const max=input.embeddedLengthMax;
     if(max!==undefined&&(!Number.isInteger(max)||max<0))return json(res,400,{error:"invalid length"});
     if(max!==undefined&&row.jwe.length>max){
      if(tickets.size>=100)return json(res,429,{error:"demo limit"});
      const t=token();tickets.set(t,{link:id,exp:Math.min(clock()+300000,row.expires*1000)});file.location=origin+"/api/shl/file/"+t;
     }else file.embedded=row.jwe;
     return json(res,200,{status:"finalized",files:[file]});
    }
    return json(res,405,{error:"method not allowed"});
   }
   if(req.method!=="GET")return json(res,405,{error:"method not allowed"});
   // Static application only; no .git, private logs, source archives or server filesystem.
   const p=pathname==="/"?"/index.html":pathname;
   if(!/^\/(?:index\.html|launch\.html|launch\/launch\.html|health\.html|receiver\.html|css\/[a-zA-Z0-9.-]+\.css|js\/[a-zA-Z0-9_./-]+\.mjs|fixtures\/[a-zA-Z0-9.-]+\.json)$/.test(p)||p.includes(".."))return json(res,404,{error:"not found"});
   try{const contents=await readFile(path.join(root,p));res.writeHead(200,{"Content-Type":mime[path.extname(p)],"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"});return res.end(contents);}catch{return json(res,404,{error:"not found"});}
  }catch{return json(res,400,{error:"invalid request"});}
 });
 return server;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const port=Number(process.env.PORT||8000);createDemoServer().listen(port,"127.0.0.1",()=>console.log("MamaSure local-only demo at http://127.0.0.1:"+port+"/"));
}
