import { CorpusSchema } from '../lib/download-schema.mjs';
import { JOB_FORMAT } from '../lib/formats.mjs';
import { z } from 'zod';
import { readFileSync } from 'node:fs';
import { runChecks, normTrim } from '../lib/layout-checks.mjs';

function requireThat(ok,message) { if (!ok) throw Error(message); }
const text = z.string().trim().min(1).max(500);
const size = z.number().min(0.01).max(1e8);
const coordinate = z.number().nonnegative().max(1e8);
const count = z.int().min(1).max(10000);
const category = z.enum(['linear','sheet-rectangular-free','sheet-rectangular-guillotine']);
const dimensions = {length:size,width:size.optional()};
const trim = z.strictObject({left:coordinate,right:coordinate,top:coordinate,bottom:coordinate});
export const proposalV1 = z.strictObject({
  format:z.literal('job-proposal/1'), attribution:text, origin:text, purpose:text,
  licence:z.literal('CC-BY-4.0'), category, units:z.enum(['mm','none (whole numbers)']),
  stock:z.strictObject(dimensions),
  rules:z.strictObject({kerf:coordinate,rotation:z.enum(['allowed','not allowed']).optional(),edge_trim:trim.optional()}),
  parts:z.array(z.strictObject({...dimensions,quantity:count})).min(1).max(1000)
});
const placement = z.strictObject({part:count,x:coordinate,y:coordinate.optional(),rotated:z.boolean().optional()});
const outcome = z.discriminatedUnion('status',[
  z.strictObject({status:z.literal('completed'),placements:z.array(z.array(placement).min(1)).min(1)}),
  z.strictObject({status:z.enum(['timeout','failed']),reason:text})
]);
export const runV1 = z.strictObject({
  format:z.literal('vendor-run/1'),licence:z.literal('CC-BY-4.0'),version:text,configuration:text.optional(),
  measured_on:z.iso.date(),hardware:text,settings:text,timing_method:text,selection:text,
  results:z.array(z.strictObject({job:z.string().regex(/^[0-9a-f]{10}$/),seconds:z.number().positive(),outcome})).min(1).max(100)
});

// Each version stays readable. Add a schema and a normalizer for new wire formats.
export const submissionFormats = {
  jobs: [proposalV1],
  runs: [runV1]
};
export function parseSubmission(kind,data) {
  const schema=submissionFormats[kind].find(s=>s.shape.format.value===data?.format);
  requireThat(schema,'Unsupported '+kind+' submission format');
  return schema.parse(data);
}

// Ignore row order and repeated rows when comparing a proposal with existing jobs.
export function fingerprint(job) {
  const s=job.stock[0], t=normTrim(job.rules.edge_trim);
  const quantities=new Map();
  for (const p of job.parts) {
    const key=job.rules.rotation==='allowed' && p.length<p.width
      ? [p.width,p.length] : [p.length,p.width];
    const k=JSON.stringify(key);
    quantities.set(k,(quantities.get(k)??0)+p.quantity);
  }
  return JSON.stringify([job.problem.category,job.units,s.length,s.width,job.rules.kerf,
    job.rules.rotation,t.left,t.right,t.top,t.bottom,[...quantities].sort()]);
}
export function checkProposal(data,corpus) {
  const p=parseSubmission('jobs',data), linear=p.category==='linear',t=normTrim(p.rules.edge_trim);
  requireThat(linear ? !p.stock.width && !p.rules.rotation && !p.rules.edge_trim : p.stock.width && p.rules.rotation,
    'Use length only for bars. Sheets need width and rotation rules');
  const l=p.stock.length-t.left-t.right, w=(p.stock.width??1)-t.top-t.bottom;
  if(p.units==='none (whole numbers)') {
    const measures=[p.stock.length,p.stock.width,p.rules.kerf,...Object.values(t),...p.parts.flatMap(x=>[x.length,x.width])];
    requireThat(measures.every(n=>n===undefined || Number.isInteger(n)),'Unitless dimensions must be whole numbers');
  }
  let total=0;
  for(const part of p.parts) {
    requireThat(linear===!part.width,'Part dimensions must match stock type');
    const fits=part.length<=l && (part.width??1)<=w;
    requireThat(fits || (p.rules.rotation==='allowed' && part.width<=l && part.length<=w),'Part exceeds usable stock');
    total+=part.quantity;
  }
  requireThat(total<=10000,'Maximum 10000 pieces');
  const job={problem:{category:p.category},units:p.units,stock:[{...p.stock,quantity:'unlimited'}],rules:p.rules,parts:p.parts};
  if(corpus) {
    const key=fingerprint(job);
    const duplicate=corpus.jobs.find(j=>fingerprint(j)===key);
    requireThat(!duplicate,'Already in the corpus as '+duplicate?.id);
  }
  return {type:'job proposal',pieces:total,job};
}

export function checkLayout(job,placements) {
  const linear=job.problem.category==='linear', s=job.stock[0];
  category.parse(job.problem.category);
  requireThat(job.stock.length===1 && s.quantity==='unlimited','Unsupported stock rules');
  const stock=[], parts=[], remaining=job.parts.map(p=>p.quantity);
  let used=0;
  for(const [id,pieces] of placements.entries()) {
    const edge=normTrim(job.rules.edge_trim);
    stock.push({id,l:s.length,w:s.width??1,trim:edge});
    const placed=[];
    for(const p of pieces) {
      const input=job.parts[p.part-1];
      requireThat(input && --remaining[p.part-1]>=0,'Unknown or excess part');
      requireThat(linear ? p.y===undefined && p.rotated===undefined : p.y!==undefined,'Check placement axes');
      requireThat(!p.rotated || job.rules.rotation==='allowed','Rotation is locked');
      const l=p.rotated?input.width:input.length,w=p.rotated?input.length:(input.width??1);
      const x=p.x,y=p.y??0,k=job.rules.kerf,eps=1e-8;
      requireThat(x>=edge.left && y>=edge.bottom && x+l<=s.length-edge.right+eps &&
        y+w<=(s.width??1)-edge.top+eps,'Outside trimmed stock');
      for (const b of placed) {
        requireThat(x+l+k<=b.x+eps || b.x+b.l+k<=x+eps || y+w+k<=b.y+eps || b.y+b.w+k<=y+eps,
          'Overlap or insufficient blade clearance');
      }
      const piece={stock:id,id:parts.length,x,y,l,w};
      parts.push(piece);
      placed.push(piece);
      used+=l*w;
    }
  }
  requireThat(remaining.every(n=>n===0),'Missing parts');
  if(job.problem.category==='sheet-rectangular-guillotine') {
    // Inflate to include blade clearance when testing straight cut separability.
    const k=job.rules.kerf;
    const [check]=runChecks({stock,parts:parts.map(p=>({...p,l:p.l+k,w:p.w+k}))},{parts:parts.length},['guillotine']);
    requireThat(check.passed,'Cannot separate with guillotine cuts');
  }
  return {stock_used:stock.length,efficiency_pct:100*used/(stock.length*s.length*(s.width??1))};
}

export function checkRun(data,listing,corpus) {
  const r=parseSubmission('runs',data);
  const mode=listing.configurations.find(c=>c.mode===r.configuration);
  requireThat(listing.configurations.length ? mode : r.configuration===undefined,'Use a listed configuration');
  const seen=new Set();
  const rows=r.results.map(row=>{
    requireThat(!seen.has(row.job),'Repeated job');
    seen.add(row.job);
    const result={job:row.job,seconds:row.seconds,status:row.outcome.status};
    if(!corpus) return result;
    const job=corpus.jobs.find(j=>j.id===row.job);
    requireThat(job && job.format===JOB_FORMAT,'Unknown corpus job '+row.job);
    const scope=mode?.categories?.length ? mode.categories : listing.categories;
    requireThat(!scope.length || scope.includes(job.problem.category),'Job outside configuration scope');
    if(row.outcome.status!=='completed') return result;
    try { return {...result,...checkLayout(job,row.outcome.placements)}; }
    catch(e) { throw Error(row.job+' '+e.message); }
  });
  return {type:'vendor-submitted',ranked:false,rows};
}

export function submissionPath(files) {
  requireThat(files.length===1,'Submit one job or run file per pull request');
  const match=/^submissions\/(jobs|runs\/([a-z0-9-]+))\/[a-z0-9][a-z0-9-]{0,79}\.json$/.exec(files[0]);
  requireThat(match,'Use submissions/jobs/SLUG.json or submissions/runs/PRODUCT/SLUG.json');
  return match[2];
}

export function readCorpus(path) {
  return CorpusSchema.parse(JSON.parse(readFileSync(path,'utf8')));
}
