import fs from 'fs';
const B='http://127.0.0.1:3000';
const key=fs.readFileSync('tmp3/key.txt','utf8').trim();
const H={'content-type':'application/json',Authorization:'Bearer '+key};
const ds=JSON.parse(fs.readFileSync('tmp3/decisions.json','utf8'));
let out='';
for(const d of ds){const {reviewId,...body}=d;const r=await fetch(B+'/api/reviews/'+reviewId,{method:'POST',headers:H,body:JSON.stringify(body)});const j=await r.json();out+=reviewId+' '+d.decision+' '+r.status+' '+(j.summary||'')+' '+JSON.stringify(j.error||'')+' '+JSON.stringify(j.warnings)+'\n';}
const r=await fetch(B+'/api/reviews?limit=20',{headers:H});const t=await r.text();out+='\nREMAINING:\n'+t;
fs.writeFileSync('tmp3/submit.out.txt',out);
