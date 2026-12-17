const{get,set,KEY}=require('./_db');
module.exports=async(req,res)=>{
  if(req.method!=='POST')return res.status(405).end();
  const key=String((req.body||{}).key||'').trim().toUpperCase();
  if(!KEY.test(key))return res.status(400).json({error:'That key format is not valid.'});
  const u=await get('key:'+key);
  if(!u)return res.status(401).json({error:'Key not found.'});
  if(u.status!=='active')return res.status(403).json({error:'This key is suspended. Contact the admin.'});
  if(u.expires&&Date.now()>u.expires)return res.status(403).json({error:'This key has expired. Buy a new one.'});
  u.last=Date.now();await set('key:'+key,u);
  res.setHeader('Set-Cookie','kbsi='+key+'; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=2592000');
  res.json({ok:true,name:u.name});
};
