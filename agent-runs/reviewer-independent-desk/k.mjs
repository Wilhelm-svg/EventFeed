import fs from 'fs';
const B='http://127.0.0.1:3000';
const key=fs.readFileSync('tmp3/key.txt','utf8').trim();
const H={'content-type':'application/json',Authorization:'Bearer '+key};
let out='';
let r=await fetch(B+'/api/sources/fetch',{method:'POST',headers:H,body:JSON.stringify({url:'https://kalfiefees-hermanus.co.za/',find:'AUGUSTUS',fresh:true})});
let j=await r.json(); out+='FETCH '+r.status+' '+j.summary+' '+JSON.stringify(j.result?.matches)+'\nTEXT: '+(j.result?.text||'').slice(0,2500)+'\n';
const snp=j.result?.snapshotId||'snp_266c316cee78ec1c';
r=await fetch(B+'/api/submissions',{method:'POST',headers:H,body:JSON.stringify({idempotencyKey:'rd1-dry-afr-1',recordType:'event',dryRun:true,claims:[
 {field:'name',value:'Kalfiefees test',evidence:{snapshotId:snp,excerpt:'AUGUSTUS 2026'}},
 {field:'town',value:'Hermanus',evidence:{snapshotId:'snp_07574fb0a9186c74',excerpt:'Hermanus'}},
 {field:'temporal',value:{type:'dated',startDate:'5 Augustus 2026',endDate:'10 Augustus 2026'},evidence:{snapshotId:snp,excerpt:'AUGUSTUS 2026'}}]})});
j=await r.json(); out+='DRY '+r.status+' '+j.summary+' '+JSON.stringify(j.result?.claims||j.error)+' when='+(j.result?.record?.whenText)+'\n';
fs.writeFileSync('tmp3/kal.out.txt',out);
