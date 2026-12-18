import test from 'node:test';
import assert from 'node:assert/strict';
import {scope,authorise,verifyProof,proofToken} from './claims.mjs';
const domains={saw:'example.com'};
const before={url:'https://example.com',claim:{status:'unclaimed',maintainers:[]}};
const after={...before,claim:{status:'claimed',maintainers:['Alice'],on:'2026-12-18'}};
const pr={id:'saw',author:'alice',files:['listings/saw/listing.yaml'],before,after,domains};

test('one product and only its public listing files',()=>{
  assert.equal(scope(pr.files),'saw');
  for(const f of ['listings/other/plans.yaml','listings/saw/../bad','db/results.sql','.github/workflows/validate.yml','listings/saw/new.js'])
    assert.throws(()=>scope([...pr.files,f]));
});
test('proof uses the editor domain and binds the author and product',async()=>{
  await authorise(pr,async (domain,token)=>{
    assert.equal(domain,'example.com');
    assert.equal(token,'cutlistbenchmarks-claim=saw:alice');
  });
  await assert.rejects(authorise({...pr,author:'someone-else'}),/sole maintainer/);
  await assert.rejects(authorise({...pr,after:{...after,url:'https://other.example'}}),/First claim/);
  await assert.rejects(authorise({...pr,domains:{}}),/editorial/);
});
test('claimed edits use only previously approved accounts',async()=>{
  const edit={...pr,before:after,after:{...after,kinds:['web']}};
  assert.equal(await authorise(edit),'Verified maintainer');
  await assert.rejects(authorise({...edit,author:'other'}),/approved maintainer/);
  await assert.rejects(authorise({...edit,after:before}),/editors/);
});
test('exact TXT or direct HTTPS line required',async()=>{
  const token=proofToken('saw','Alice');
  assert.equal(await verifyProof(domains.saw,token,async()=>[[token.slice(0,9),token.slice(9)]]),'DNS');
  assert.equal(await verifyProof(domains.saw,token,async()=>[],async(url,options)=>{
    assert.equal(options.redirect,'error');
    return new Response(token+'\n');
  }),'HTTPS');
  await assert.rejects(verifyProof(domains.saw,token,async()=>[['alice']],async()=>new Response(token+'x')),/Missing proof/);
});
