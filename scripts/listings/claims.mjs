import dns from 'node:dns/promises';
import { isDeepStrictEqual } from 'node:util';

const login = /^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i;
export function proofToken(id, user) {
  if (!login.test(user) || user.includes('--')) throw Error('Use your GitHub username without @');
  return 'cutlistbenchmarks-claim='+id+':'+user.toLowerCase();
}

export async function verifyProof(host, token, resolve=dns.resolveTxt, get=fetch) {
  if(!host || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host)) throw Error('Request editorial verification for this project');
  const records=await resolve(host).catch(()=>[]);
  if(records.some(parts=>parts.join('').trim()===token)) return 'DNS';
  try {
    const res=await get('https://'+host+'/.well-known/cutlistbenchmarks.txt',
      {redirect:'error',signal:AbortSignal.timeout(8000)});
    if(res.ok && (await res.text()).split(/\r?\n/).some(line=>line.trim()===token)) return 'HTTPS';
  } catch {}
  throw Error('Missing proof on '+host+' — publish '+token+' in DNS TXT or /.well-known/cutlistbenchmarks.txt');
}

export function scope(files) {
  if(!files.length) throw Error('No changed files');
  const ids=files.map(f=>{
    const match=/^listings\/([a-z0-9-]+)\/(?:(?:listing|features|plans|machines|reviews)\.yaml|description\.md)$/.exec(f);
    if(!match) throw Error('Only listing files may change');
    return match[1];
  });
  if(new Set(ids).size!==1) throw Error('Change one product per pull request');
  return ids[0];
}

export async function authorise({id,before,after,files,author,domains},proof=verifyProof) {
  const existing=before.claim;
  const user=author.toLowerCase();
  const token=proofToken(id,user);
  if(existing.status==='claimed') {
    if(!existing.maintainers.some(m=>m.toLowerCase()===user)) throw Error('PR author is not an approved maintainer');
    for(const key of ['claim','url','maker','created','created_note','operator_disclosure','entrant'])
      if(!isDeepStrictEqual(before[key],after[key])) throw Error('Contact the editors to change '+key);
    return 'Verified maintainer';
  }
  if(files.length!==1 || files[0]!=='listings/'+id+'/listing.yaml' ||
     !isDeepStrictEqual({...after,claim:existing},before)) throw Error('First claim only. Edit product details after approval');
  const c=after.claim;
  if(c.status!=='claimed'|| !c.on || c.maintainers.length!==1 || c.maintainers[0].toLowerCase()!==user)
    throw Error('Claim with the PR author as sole maintainer and include the date');
  return proof(domains[id],token);
}
