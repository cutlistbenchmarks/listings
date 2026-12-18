import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import YAML from 'yaml';
import {contracts,schemaFiles,checkArchive} from './contracts.mjs';
import {parseSubmission,checkProposal} from './submissions.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const get=file=>readFileSync(root+file,'utf8');
// These tests run in the generated repository, including the temporary release preview.
const publicRepo=JSON.parse(get('package.json')).name==='cutlistbenchmarks-listings';
test('published schemas match their parsers and existing submissions remain readable',{skip:!publicRepo},()=>{
  for(const [file,text] of schemaFiles(get)) assert.equal(get(file),text,file);
  checkArchive(root);
});
test('listing guide, claim block and benchmark examples still parse',{skip:!publicRepo},()=>{
  const schemas=contracts(get);
  const examples=[...get('listings/README.md').matchAll(/```yaml\n([\s\S]*?)\n```/g)];
  const names=['description','listing','machines','features','plans','reviews'];
  assert.equal(examples.length,names.length);
  for(const [i,name] of names.entries()) schemas[name].parse(YAML.parse(examples[i][1].replace(/^---\n|\n---$/g,'')));
  schemas.listing.shape.claim.parse(YAML.parse(get('README.md').match(/```yaml\n([\s\S]*?)\n```/)[1]).claim);
  const records=[...get('SUBMISSIONS.md').matchAll(/```json\n([\s\S]*?)\n```/g)].map(m=>JSON.parse(m[1]));
  assert.equal(records.length,2);
  checkProposal(records[0]);
  parseSubmission('runs',records[1]);
});
