const U=process.env.UPSTASH_REDIS_REST_URL||process.env.KV_REST_API_URL,K=process.env.UPSTASH_REDIS_REST_TOKEN||process.env.KV_REST_API_TOKEN;
const r=async(...c)=>{const x=await fetch(U,{method:'POST',headers:{Authorization:'Bearer '+K},body:JSON.stringify(c)});const j=await x.json();if(j.error)throw new Error(j.error);return j.result};
const get=async k=>{const v=await r('GET',k);return v?JSON.parse(v):null};
const set=(k,o)=>r('SET',k,JSON.stringify(o));
const KEY=/^KBSI(-[A-Z0-9]{4}){3}$/;
const cookie=req=>((req.headers.cookie||'').match(/kbsi=(KBSI(?:-[A-Z0-9]{4}){3})/)||[])[1];
const check=async req=>{const k=cookie(req);if(!k)return null;const u=await get('key:'+k);if(!u||u.status!=='active'||(u.expires&&Date.now()>u.expires))return null;return{k,u}};
module.exports={r,get,set,check,KEY};
