// Always execute this from a trusted checkout. Read proposed files as data from Git.
import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync,lstatSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {checkProposal,checkRun,submissionPath,readCorpus} from './submissions.mjs';
import YAML from 'yaml';
import {ListingSchema,MachinesSchema,PlansSchema,FeaturesSchema,ReviewsSchema,featureOk,ProfileSchema} from '../lib/listing-schema.mjs';
import {scope,authorise} from './claims.mjs';

const assert=(ok,msg)=>{if(!ok) throw Error(msg)};
const parse=s=>YAML.parse(s,{maxAliasCount:0});
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:2**20});
const unique=(a,msg)=>assert(new Set(a).size===a.length,msg);
const disk=(file)=>{
  if(!existsSync(file)) return;
  assert(lstatSync(file).isFile(),'Expected a regular file');
  return readFileSync(file,'utf8');
};
export function validate(root, id, proposed=new Map()) {
  const read=(name)=>disk(join(root,'reference',name));
  const {categories,algorithms,limits,machines,studies}=JSON.parse(read('ids.json'));
  const {features}=parse(read('features.yaml'));
  const makers=parse(read('machine-makers.yaml'));
  const dir=join(root,'listings',id);
  assert(lstatSync(dir).isDirectory(),'Unknown listing');
  const get=(file)=>proposed.has(file)?proposed.get(file):disk(join(dir,file));
  const data=(file,schema,fallback)=>{
    const s=get(file+'.yaml');
    if(s===undefined && fallback!==undefined) return fallback;
    try {return schema.parse(parse(s));} catch(e){throw Error(file+'.yaml: '+e.message)}
  };
  const listing=data('listing',ListingSchema(categories));
  const plans=data('plans',PlansSchema(limits),[]);
  const values=data('features',FeaturesSchema(Object.keys(features)),{});
  const connections=data('machines',MachinesSchema(Object.keys(makers),machines),[]);
  const reviews=data('reviews',ReviewsSchema,[]);
  const modes=listing.configurations.map(c=>c.mode);
  const planIds=plans.map(p=>p.id);
  const algIds=listing.algorithms.map(a=>a.id);
  unique(planIds,'Duplicate plan');
  unique(algIds,'Duplicate algorithm');
  unique(modes.map(m=>m.toLowerCase().replace(/[^a-z0-9]+/g,'-')),'Duplicate mode');
  unique(connections.map(c=>c.maker+':'+c.type),'Duplicate machine connection');
  for(const a of algIds) assert(algorithms.includes(a),'Unknown algorithm '+a);
  for(const c of listing.configurations) assert(!c.algorithm||algIds.includes(c.algorithm),'Unknown algorithm for '+c.mode);
  for(const p of plans) for(const m of p.configurations) assert(modes.includes(m),'Unknown mode '+m);
  for(const [k,v] of Object.entries(values)) {
    assert(featureOk(features[k],v.value),'Wrong type or choice for '+k);
    for(const plan of v.plans) assert(planIds.includes(plan),'Unknown plan '+plan);
  }
  for(const r of reviews) {
    assert(studies.includes(r.study),'Unknown study');
    assert(r.job==='*'||/^[0-9a-f]{10}$/.test(r.job),'Use the public job ID or *');
    assert(modes.length ? modes.includes(r.configuration) : r.configuration===undefined,'Invalid review configuration');
    assert(r.status!=='disputed'||r.statement?.trim(),'Explain the dispute');
  }
  const md=get('description.md');
  if(md!==undefined){
    const match=/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]+)$/.exec(md);
    assert(match,'Add author and updated front matter');
    const meta=ProfileSchema.parse(parse(match[1]));
    if(proposed.has('description.md')) assert(meta.author==='maker','Use author: maker');
    assert(!/[<>]|!\[|\]\s*\(|^\s*\[.*?\]:/m.test(match[2]),'Use plain paragraphs and lists without HTML, links or embeds');
  }
  if(proposed.size) {
    for(const [file,rows] of [['features.yaml',values],['plans.yaml',plans],['machines.yaml',connections]]) {
      if(!proposed.has(file)) continue;
      const previous=parse(disk(join(dir,file))??'{}');
      for(const [k,item] of Object.entries(rows)) if(item.source==='checked-by-us')
        assert(isDeepStrictEqual(item,previous[k]),'Use maker or public-docs for new or changed facts');
    }
  }
  return listing;
}

export async function submission(root,files,contents,author,corpus) {
  const id=submissionPath(files);
  assert(Buffer.byteLength(contents)<=524288,'Submission limit is 512 KiB');
  if(!id) return checkProposal(JSON.parse(contents),corpus);
  const listing=validate(root,id);
  if(author!==undefined) {
    assert(listing.claim.status==='claimed','Claim this product before submitting runs');
    await authorise({id,before:listing,after:listing,files,author});
  }
  return checkRun(JSON.parse(contents),listing,corpus);
}

if(import.meta.main) {
  const root=process.cwd();
  if(process.argv[2]==='review') {
    const [file,path]=process.argv.slice(3);
    submissionPath([file]);
    console.log(JSON.stringify(await submission(root,[file],disk(file),undefined,readCorpus(path)),null,2));
  } else if(process.argv[2]==='pr'){
    const {pull_request:pr}=JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH));
    const base=pr.base.sha, merge=process.env.GITHUB_SHA;
    assert(git('rev-parse','HEAD').trim()===base,'Expected trusted base checkout');
    assert(git('show','-s','--format=%P',merge).trim()===base+' '+pr.head.sha,'Unexpected merge parents');
    const files=git('diff','--no-renames','--name-only','-z',base,merge).split('\0').filter(Boolean);
    if(files.some(f=>f.startsWith('submissions/'))) {
      submissionPath(files);
      const file=files[0];
      assert(!git('ls-tree',base,'--',file),'Add a new file. Existing submissions are immutable');
      assert(git('ls-tree',merge,'--',file).startsWith('100644 blob '),'Submit a regular JSON file');
      const corpus=process.env.CLB_CORPUS ? readCorpus(process.env.CLB_CORPUS) : undefined;
      const report=await submission(root,files,git('show',merge+':'+file),pr.user.login,corpus);
      console.log(report.type,corpus?'Corpus checks passed':'Format only. Editor must check against corpus before merging');
      process.exit(0);
    }
    const id=scope(files);
    const proposed=new Map();
    for(const file of files) {
      assert(git('ls-tree',merge,'--',file).startsWith('100644 blob '),'Only regular files can be added or edited');
      const text=git('show',merge+':'+file);
      assert(Buffer.byteLength(text)<=65536,'Maximum file size is 64 KiB');
      proposed.set(file.split('/')[2],text);
    }
    const before=validate(root,id),after=validate(root,id,proposed);
    const domains=JSON.parse(disk('reference/claim-domains.json'));
    console.log(await authorise({id,before,after,files,domains,author:pr.user.login}));
  } else {
    for(const id of readdirSync('listings').filter(id=>/^[a-z0-9-]+$/.test(id))) validate(root,id);
    console.log('Listing files passed');
  }
}
