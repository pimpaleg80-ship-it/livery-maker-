const fs=require('fs'),path=require('path'),{check}=require('./_db');
module.exports=async(req,res)=>{
  const a=await check(req);
  if(!a){res.setHeader('Location','/?e=1');return res.status(302).end()}
  res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Cache-Control','no-store');
  res.send(fs.readFileSync(path.join(process.cwd(),'private','tool.html'),'utf8'));
};
