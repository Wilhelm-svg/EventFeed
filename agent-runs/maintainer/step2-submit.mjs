// Step 2: resubmit dates for the two whale records from the sources the independent reviewer named.
import { call } from './api.mjs';
const whale = 'snp_2ddbbc18ee3d0a13';
const fest = 'snp_d9bce1fd7c92298a';

const s = await call('submit_findings', {
  idempotencyKey: 'whale-season-dates-2', recordType: 'event', recordId: 'evt_88f80e76734d',
  claims: [
    { field: 'temporal', value: { type: 'seasonal', startMonth: 'June', endMonth: 'November' }, evidence: { snapshotId: whale, excerpt: 'the Whale season is early June to late November' } },
    { field: 'whatToExpect', value: 'Whales are wild and come close to shore in these months; a local operator describes the season as early June to late November. Sightings on a given day are not guaranteed.', evidence: { snapshotId: whale, excerpt: 'in the hope of spotting one of these gentle creatures' } },
  ],
}, 'sub-whale');
console.log(JSON.stringify(s.result?.claims?.map((c) => [c.field, c.status, c.code, c.tier]) ?? s.error));

const f = await call('submit_findings', {
  idempotencyKey: 'whale-festival-dates-2', recordType: 'event', recordId: 'evt_10091eabcc49',
  claims: [
    { field: 'temporal', value: { type: 'recurring', frequency: 'annual', months: ['October'], typicalDates: 'early October (the 2026 festival ran 2-4 October 2026); next edition not yet announced' }, evidence: { snapshotId: fest, excerpt: 'Taking place from 2-4 October 2026', sourceKind: 'official' } },
    { field: 'officialUrl', value: 'https://hermanuswhalefestival.co.za/', evidence: { snapshotId: fest, excerpt: 'Hermanus Whale Festival', sourceKind: 'official' } },
    { field: 'description', value: 'Annual eco-marine festival celebrating the return of southern right whales to Hermanus, with land-based whale watching.', evidence: { snapshotId: fest, excerpt: "the world's only eco-marine festival", sourceKind: 'official' } },
  ],
}, 'sub-fest');
console.log(JSON.stringify(f.result?.claims?.map((c) => [c.field, c.status, c.code, c.tier]) ?? f.error));
