import fs from 'fs';
const B='http://127.0.0.1:3000';
const key=fs.readFileSync('tmp3/key.txt','utf8').trim();
const urls={
 fyn:['https://www.hermanusfynarts.co.za/','24 June 2027'],
 mkt:['https://hermanuscountrymarket.co.za/','every Saturday'],
 whale:['https://hermanus-tourism.co.za/whale-watching-in-hermanus-south-africa-2022%ef%bf%bc/','June to December'],
 wfest:['https://www.whalehermanus.com/','late Sept'],
 fest:['https://hermanus-tourism.co.za/things-to-do/festivals-and-markets/','Women'],
 rot:['https://rotaryhermanus.co.za/hermanus-carols-2026/','16 December'],
};
for (const [k,[url,find]] of Object.entries(urls)){
 const r=await fetch(B+'/api/sources/fetch',{method:'POST',headers:{'content-type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify({url,find,fresh:true})});
 const t=await r.text(); fs.writeFileSync('tmp3/src_'+k+'.json',r.status+'\n'+t);
 let j; try{j=JSON.parse(t)}catch{}
 console.log(k,r.status,j?.result?.snapshotId, Object.keys(j?.result||{}).join(','), (j?.result?.text||'').length);
}
