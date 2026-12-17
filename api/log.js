const{check,set}=require('./_db');
module.exports=async(req,res)=>{
  if(req.method!=='POST')return res.status(405).end();
  const a=await check(req);
  if(!a)return res.status(401).json({error:'Key suspended or expired.'});
  if(!req.query.check){a.u.skins=(a.u.skins||0)+1;a.u.last=Date.now();await set('key:'+a.k,a.u)}
  res.json({ok:true});
};
