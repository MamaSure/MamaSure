import QRCode from "./vendor/qr/index.mjs";
import ErrorLevel from "./vendor/qr/QRErrorCorrectLevel.mjs";
// Browser-local encoding: no QR service receives the link or its key.
export function qrMatrix(value) {
 if(typeof value!=="string"||!value.length||/[^\x20-\x7e]/.test(value)||value.length>2000)throw Error("invalidQR");
 const qr=new QRCode(-1,ErrorLevel.M);qr.addData(value);qr.make();
 return qr.modules.map(row=>row.map(Boolean));
}
export function drawQR(canvas,value) {
 const matrix=qrMatrix(value),n=matrix.length,quiet=4,scale=Math.max(4,Math.floor(360/(n+quiet*2)));
 canvas.width=canvas.height=(n+quiet*2)*scale;
 const ctx=canvas.getContext("2d");if(!ctx)throw Error("qrUnavailable");
 ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle="#000";
 matrix.forEach((row,y)=>row.forEach((dark,x)=>{if(dark)ctx.fillRect((x+quiet)*scale,(y+quiet)*scale,scale,scale);}));
}
