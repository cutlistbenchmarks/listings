// Generate editor-readable JSON Schema directly from the parsers used in CI.
import {z} from 'zod';
import YAML from 'yaml';
import {readFileSync,readdirSync,lstatSync,existsSync} from 'node:fs';
import {join,relative} from 'node:path';
import {JobSchema,CorpusSchema,ManifestSchema,LayoutSchema} from '../lib/download-schema.mjs';
import * as model from '../lib/listing-schema.mjs';
import {JOB_FORMAT,LAYOUT_FORMAT} from '../lib/formats.mjs';
import {submissionFormats,submissionPath,parseSubmission} from './submissions.mjs';

export function contracts(get) {
  const {categories,limits,machines}=JSON.parse(get('reference/ids.json'));
  const features=model.MasterFeaturesSchema(categories);
  const makers=model.MachineMakersSchema(machines);
  const load=(file,schema)=>schema.parse(YAML.parse(get(file),{maxAliasCount:0}));
  const master=load('reference/features.yaml',features);
  const brands=load('reference/machine-makers.yaml',makers);
  const registry={
    job:JobSchema,corpus:CorpusSchema,manifest:ManifestSchema,layout:LayoutSchema,
    listing:model.ListingSchema(categories),
    features:model.FeaturesSchema(Object.keys(master.features)),
    machines:model.MachinesSchema(Object.keys(brands),machines),
    plans:model.PlansSchema(limits),reviews:model.ReviewsSchema,description:model.ProfileSchema,
    algorithm:model.AlgorithmSchema(categories),'feature-definitions':features,'machine-brands':makers
  };
  for(const schemas of Object.values(submissionFormats)) for(const schema of schemas) {
    const key=schema.shape.format.value.replace('/','-v');
    if(registry[key]) throw Error('Duplicate submission schema '+key);
    registry[key]=schema;
  }
  return registry;
}

export function schemaFiles(get) {
  const registry=contracts(get);
  const files=new Map();
  const index={job:JOB_FORMAT,layout:LAYOUT_FORMAT,schemas:{}};
  for(const [name,schema] of Object.entries(registry)) {
    const path='schemas/'+name+'.schema.json';
    index.schemas[name]=path;
    files.set(path,JSON.stringify(z.toJSONSchema(schema,{io:'input'}),null,2)+'\n');
  }
  files.set('schemas/index.json',JSON.stringify(index,null,2)+'\n');
  return files;
}

// Historical submissions must remain parseable even if a product changes modes.
export function checkArchive(root) {
  const dir=join(root,'submissions');
  if(!existsSync(dir)) return 0;
  let count=0;
  function visit(folder) {
    if(!lstatSync(folder).isDirectory()) throw Error('Expected submission directory');
    for(const entry of readdirSync(folder,{withFileTypes:true})) {
      const path=join(folder,entry.name);
      if(entry.isDirectory()) {visit(path);continue;}
      if(!entry.isFile()) throw Error('Expected regular submission');
      const file=relative(root,path).replaceAll('\\','/');
      try {
        const id=submissionPath([file]);
        parseSubmission(id?'runs':'jobs',JSON.parse(readFileSync(path,'utf8')));
        count++;
      } catch(e) {throw Error(file+' '+e.message);}
    }
  }
  visit(dir);
  return count;
}
