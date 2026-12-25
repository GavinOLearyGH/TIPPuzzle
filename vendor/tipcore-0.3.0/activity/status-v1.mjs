// TIPCore Activity Status v1.2.0 — backward-compatible, same-origin metadata.
export const ACTIVITY_VERSION="1.2.0";
export const activityKey=id=>"tipcore.activity.v1."+id;
const validId=id=>typeof id==="string"&&/^[a-z][a-z0-9-]{0,63}$/.test(id);
const validLabel=label=>typeof label==="string"&&label.length>0&&label.length<=100&&!/[\u0000-\u001f\u007f]/.test(label);
const validKey=key=>typeof key==="string"&&/^[a-zA-Z0-9.:-]{1,160}$/.test(key);
const validExpiry=n=>Number.isSafeInteger(n)&&n>0;
// Change detector only; not authentication or a competition security boundary.
export function fingerprint(raw){
 let a=2166136261,b=5381;
 for(let i=0;i<raw.length;i++){const c=raw.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b,33)^c;}
 return raw.length+":"+(a>>>0).toString(16)+":"+(b>>>0).toString(16);
}
export function clearActivity(storage,id){
 try{if(validId(id))storage.removeItem(activityKey(id));}catch{}
}
export function publishActivity(storage,id,sourceKey,raw,label,options={}){
 if(!validId(id))return false;
 try{
  const {resumeId,expiresAt}=options;
  if(!validKey(sourceKey)||typeof raw!=="string"||!raw||!validLabel(label)||storage.getItem(sourceKey)!==raw||
    (resumeId!==undefined&&!validId(resumeId))||(expiresAt!==undefined&&!validExpiry(expiresAt))){clearActivity(storage,id);return false;}
  const record={schemaVersion:1,productId:id,state:"resumable",label,sourceFingerprint:fingerprint(raw)};
  if(resumeId!==undefined||expiresAt!==undefined)Object.assign(record,{sourceKey,resumeId,expiresAt});
  const next=JSON.stringify(record);if(storage.getItem(activityKey(id))!==next)storage.setItem(activityKey(id),next);
  return true;
 }catch{clearActivity(storage,id);return false;}
}
export function readActivity(storage,id,sourceKey,now=Date.now()){
 if(!validId(id)||!validKey(sourceKey))return null;
 try{
  const record=JSON.parse(storage.getItem(activityKey(id)));
  if(!record||record.schemaVersion!==1||record.productId!==id||record.state!=="resumable"||!validLabel(record.label)||
   (record.sourceKey!==undefined&&record.sourceKey!==sourceKey)||(record.resumeId!==undefined&&!validId(record.resumeId))||
   (record.expiresAt!==undefined&&(!validExpiry(record.expiresAt)||!Number.isFinite(now)||now>=record.expiresAt)))return null;
  const raw=storage.getItem(sourceKey);if(!raw||record.sourceFingerprint!==fingerprint(raw))return null;
  return Object.freeze({productId:id,state:"resumable",label:record.label,
   ...(record.sourceKey!==undefined?{sourceKey}:{}),...(record.resumeId!==undefined?{resumeId:record.resumeId}:{}),
   ...(record.expiresAt!==undefined?{expiresAt:record.expiresAt}:{})});
 }catch{return null;}
}
// Consumer allowlist: no metadata-supplied URL or arbitrary storage key is accepted.
export const ACTIVITY_PRODUCTS=Object.freeze(["tipdots","tipwars","tipdaily","tippuzzle"]);
const dated=/^\d{4}-\d{2}-\d{2}$/;
// The product owns board shape, recency and progress. This consumer checks only
// the advertised daily ID, exact source binding and the ET civil-day window.
// Keep this slice self-contained for existing locally vendored consumers.
const puzzleId=/^bb-daily-v1-(\d{4}-\d{2}-\d{2})-(easy|medium|hard|championship)$/;
const puzzlePrefix="tippuzzle.blueprint.daily.v1.";
function puzzleWindow(now){
 if(!Number.isSafeInteger(now)||now<0)return null;
 const fmt=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",calendar:"gregory",numberingSystem:"latn",year:"numeric",month:"2-digit",day:"2-digit"});
 const day=ms=>{
  const parts=Object.fromEntries(fmt.formatToParts(ms).map(p=>[p.type,p.value]));
  return parts.year.padStart(4,"0")+"-"+parts.month+"-"+parts.day;
 };
 const date=day(now);
 // In America/New_York every civil day is at most 25h. Binary search the
 // first millisecond of the next calendar date; handles both DST transitions.
 let lo=now,hi=now+27*3600000;
 if(day(hi)===date)return null;
 while(hi-lo>1){const mid=Math.floor((lo+hi)/2);if(day(mid)===date)lo=mid;else hi=mid;}
 return {date,expiresAt:hi};
}
function readPuzzleActivity(storage,record,now){
 const {resumeId:target,sourceKey:key,expiresAt}=record;
 if(typeof target!=="string"||!validExpiry(expiresAt))return null;
 const match=puzzleId.exec(target);
 if(!match||match[0]!==target||key!==puzzlePrefix+target)return null;
 const window=puzzleWindow(now);
 if(!window||match[1]!==window.date||expiresAt!==window.expiresAt||now>=expiresAt)return null;
 const weekend=[0,6].includes(new Date(window.date+"T00:00:00.000Z").getUTCDay());
 const levels=weekend?["medium","hard","championship"]:["easy","medium","hard"];
 if(!levels.includes(match[2]))return null;
 const activity=readActivity(storage,"tippuzzle",key,now);
 // Recheck the returned metadata against the validated record in case storage
 // changed between reads. No save parsing or writeback, no arbitrary URLs.
 return activity?.resumeId===target&&activity.sourceKey===key&&activity.expiresAt===expiresAt?activity:null;
}

export function readProductActivity(storage,id,now=Date.now()){
 if(!ACTIVITY_PRODUCTS.includes(id))return null;
 try{
  const record=JSON.parse(storage.getItem(activityKey(id)));if(!record)return null;
  const key=record.sourceKey, target=record.resumeId;
  if(id==="tippuzzle")return readPuzzleActivity(storage,record,now);
  if(id==="tipdots"&&(key===undefined||key==="tipdots.match.v1")&&(target===undefined||target==="match"))return readActivity(storage,id,"tipdots.match.v1",now);
  if(id==="tipwars"){
   if(target==="classic"&&key==="tipwars.v05.save")return readActivity(storage,id,key,now);
   if(target==="weekly-practice"&&typeof key==="string"&&/^tipwars\.v(?:17|14|11)\.week\.\d{4}-\d{2}-\d{2}$/.test(key)&&validExpiry(record.expiresAt))return readActivity(storage,id,key,now);
   if(target==="weekly-official"&&key==="tipwars.activity.official.v1"&&validExpiry(record.expiresAt)){
    // The receipt is also bound to the device's existing identity; never parse or copy the credential.
    const token=storage.getItem("tipwars.shared.identity.v1"), receipt=JSON.parse(storage.getItem(key));
    if(!/^[a-f0-9]{64}$/.test(token||"")||receipt?.identityFingerprint!==fingerprint(token)||receipt.expiresAt!==record.expiresAt)return null;
    return readActivity(storage,id,key,now);
   }
  }
  if(id==="tipdaily"&&["three","nine","eighteen"].includes(target)&&typeof key==="string"&&key.startsWith("irish-par-"+target+":")&&dated.test(key.slice(("irish-par-"+target+":").length))&&validExpiry(record.expiresAt))return readActivity(storage,id,key,now);
 }catch{}
 return null;
}
