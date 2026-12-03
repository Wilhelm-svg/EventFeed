import fs from 'fs';
const B='http://127.0.0.1:3000';
const key=fs.readFileSync('tmp3/key.txt','utf8').trim();
const H={'content-type':'application/json',Authorization:'Bearer '+key};
async function call(name,method,path,body){const r=await fetch(B+path,{method,headers:H,body:body?JSON.stringify(body):undefined});fs.writeFileSync('tmp3/v_'+name+'.json',r.status+'\n'+await r.text());}
await call('instr','GET','/api/instructions?tool=submit_findings');
await call('sport','GET','/api/glossary?term=sport');
await call('roadrace','GET','/api/glossary?term=road%20race');
await call('festive','GET','/api/glossary?term=festive');
await call('pr','POST','/api/sources/fetch',{url:'http://www.parkrun.co.za/hermanus',find:'Saturday',fresh:true});
await call('fern','POST','/api/sources/fetch',{url:'https://www.fernkloof.org.za/index.php/hermanus-botanical-society/annual-wildflower-festival',find:'Festival',fresh:true});
await call('hwf','POST','/api/sources/fetch',{url:'https://hermanuswhalefestival.co.za/',find:'2027',fresh:true});
await call('dry','POST','/api/submissions',{idempotencyKey:'rd1-dry-monthly-1',recordType:'event',dryRun:true,claims:[
 {field:'name',value:'Onrus Market',evidence:{snapshotId:'snp_07574fb0a9186c74',excerpt:'Onrus Market'}},
 {field:'town',value:'Hermanus',evidence:{snapshotId:'snp_07574fb0a9186c74',excerpt:'Hermanus'}},
 {field:'temporal',value:{type:'recurring',frequency:'monthly',daysOfWeek:['saturday'],startTime:'9h00',endTime:'12h00'},evidence:{snapshotId:'snp_07574fb0a9186c74',excerpt:'first Saturday of every month at the De Wet Hall from 9h00-12h00'}}]});
await call('dry2','POST','/api/submissions',{idempotencyKey:'rd1-dry-weekly-1',recordType:'event',dryRun:true,claims:[
 {field:'name',value:'Lemm\u2019s Corner market',evidence:{snapshotId:'snp_07574fb0a9186c74',excerpt:'Lemm\u2019s Corner'}},
 {field:'town',value:'Hermanus',evidence:{snapshotId:'snp_07574fb0a9186c74',excerpt:'Hermanus'}},
 {field:'datesConfirmed',value:false},
 {field:'temporal',value:{type:'recurring',frequency:'weekly',daysOfWeek:['saturday','sunday'],startTime:'8h30',endTime:'15h00'},evidence:{snapshotId:'snp_07574fb0a9186c74',excerpt:'Every weekend, weather permitting, a bustling market can be found at Lemm\u2019s Corner from 8h30 to15h00.'}}]});
console.log('ok');
