import test from 'node:test';
import assert from 'node:assert/strict';
import {checkRun,checkProposal,submissionPath} from './submissions.mjs';
import {submission} from './validate.mjs';

const licence='CC-BY-4.0';
const p={format:'job-proposal/1',attribution:'A',purpose:'Test',origin:'Synthetic',licence,
  category:'sheet-rectangular-guillotine',units:'mm',stock:{length:100,width:80},
  rules:{kerf:3,rotation:'not allowed',edge_trim:{left:1,right:0,bottom:0,top:0}},
  parts:[{length:40,width:30,quantity:2}]};
const job={...checkProposal(p).job,id:'a123456789',format:'cutlistbenchmarks-job/2'};
const corpus={jobs:[job]};
const listing={configurations:[{mode:'Fast',categories:[p.category]}]};
const placements=[[{part:1,x:1,y:0},{part:1,x:44,y:0}]];
const result={job:job.id,seconds:1.4,outcome:{status:'completed',placements}};
const run={format:'vendor-run/1',version:'1',configuration:'Fast',measured_on:'2026-01-01',hardware:'CPU',
  timing_method:'wall clock',settings:'defaults',selection:'first job',licence,results:[result]};
test('public proposals and vendor submissions have distinct, single-file scopes',async()=>{
  const path='submissions/jobs/demo.json';
  assert.equal(submissionPath([path]),undefined);
  assert.equal(submissionPath(['submissions/runs/tool/demo.json']),'tool');
  for(const bad of [[path,path],[path,'listings/tool/listing.yaml'],['submissions/jobs/../demo.json'],['submissions/jobs/abc.js']])
    assert.throws(()=>submissionPath(bad));
  assert.equal((await submission('.', [path],JSON.stringify(p),'anyone')).pieces,2);
});
test('new jobs need valid quantities, dimensions, rights and distinct geometry',()=>{
  for(const bad of [{licence:'unknown'},{parts:[]},{customer:'private'},{stock:{length:40,width:80}},
    {parts:[{...p.parts[0],quantity:0}]}]) assert.throws(()=>checkProposal({...p,...bad}));
  const one={...p.parts[0],quantity:1};
  assert.throws(()=>checkProposal({...p,parts:[one,one]},corpus),/Already/);
  const bar={...p,category:'linear',rules:{kerf:2},stock:{length:80},parts:[{length:72,quantity:1}]};
  assert.equal(checkProposal(bar).pieces,1);
});
test('results derive stock and yield from placements and cannot grant rank',()=>{
  const report=checkRun(run,listing,corpus);
  assert.equal(report.ranked,false);
  assert.equal(report.rows[0].stock_used,1);
  assert.equal(report.rows[0].efficiency_pct,30);
  for(const bad of [{ranked:true},{configuration:'Unknown'},{results:[result,result]},
    {results:[{...result,seconds:0}]},{results:[{...result,job:'9999999999'}]}])
    assert.throws(()=>checkRun({...run,...bad},listing,corpus));
});
test('reject trim, kerf, overlap, out-of-bounds, rotation and quantity errors',()=>{
  for(const change of [{x:0},{x:43},{x:1},{x:61},{rotated:true},{part:2},null]){
    const pieces=change?[placements[0][0],{...placements[0][1],...change}]:[placements[0][0]];
    const outcome={status:'completed',placements:[pieces]};
    assert.throws(()=>checkRun({...run,results:[{...result,outcome}]},listing,corpus));
  }
});
test('failed attempts have a reason and no stock figure',()=>{
  const outcome={status:'timeout',reason:'Time budget exceeded'};
  const report=checkRun({...run,results:[{...result,outcome}]},listing,corpus);
  assert.equal(report.rows[0].stock_used,undefined);
});
