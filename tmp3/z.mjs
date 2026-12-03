import fs from 'fs';
const B='http://127.0.0.1:3000';
const key=fs.readFileSync('tmp3/key.txt','utf8').trim();
const H={'content-type':'application/json',Authorization:'Bearer '+key};
const body={decision:'approve',checksPerformed:"Tried the steps on real pages. fetch_source fresh on https://rotaryhermanus.co.za/hermanus-carols-2026/ (snp_0a867922ba870253): URL says 2026 but text says 'Tuesday, 16 December 2025', a past edition compared with fetchedAt 2026-12-03, so steps 1-3 apply. fetch_source fresh on https://kalfiefees-hermanus.co.za/ (snp_266c316cee78ec1c): '5-10 AUGUSTUS 2026' present. A dryRun with startDate '5 Augustus 2026' was rejected DATE_INVALID, which confirms step 4's advice to quote the Afrikaans words but send a parseable value and check whenText. Both evidence excerpts support their stated claims. Steps are specific, model-neutral, research-only and consistent with the approved recurring-events packet."};
let r=await fetch(B+'/api/reviews/rev_6037fbe5255a',{method:'POST',headers:H,body:JSON.stringify(body)});let j=await r.json();
let out=r.status+' '+j.summary+'\n';
r=await fetch(B+'/api/reviews?limit=20',{headers:H});j=await r.json();out+='REMAINING '+j.result.reviews.length+' '+j.summary+'\n';
fs.writeFileSync('tmp3/final.out.txt',out);
