import {z} from 'zod';
import {JOB_FORMAT,LAYOUT_FORMAT} from './formats.mjs';

const id=z.string().regex(/^[0-9a-f]{10}$/);
const count=z.int().positive(), size=z.number().positive(), coord=z.number().nonnegative();
const units=z.enum(['mm','none (whole numbers)']);
const trim=z.strictObject({left:coord,right:coord,top:coord,bottom:coord});
const dimensions={length:size,width:size.optional()};
const licence=z.literal('CC-BY-4.0');
export const OriginSchema=z.strictObject({
  kind:z.enum(['generated','published','production','constructed','research','contributed']),
  collection:z.string().min(1),source:z.url(),licence,method:z.string().min(1),
  reference:z.strictObject({title:z.string().min(1),url:z.url()}).optional(),
  family:z.string().optional(),accessed:z.iso.date().optional()
});
export const JobSchema=z.strictObject({
  format:z.literal(JOB_FORMAT),id,origin:OriginSchema.optional(),url:z.url(),description:z.string(),tags:z.array(z.string()),
  problem:z.strictObject({category:z.string(),path:z.array(z.string()),cuts:z.string().optional(),objective:z.string()}),
  units,rules:z.strictObject({kerf:coord,rotation:z.enum(['allowed','not allowed','not stated']).optional(),edge_trim:trim.optional()}),
  stock:z.array(z.strictObject({...dimensions,quantity:z.literal('unlimited')})).min(1),
  parts:z.array(z.strictObject({...dimensions,name:z.string(),quantity:count})).min(1),
  fewest_possible:z.strictObject({stock:count,how_known:z.string()}).optional(),licence
});
export const CorpusSchema=z.strictObject({
  format:z.literal(JOB_FORMAT+' list'),licence,licence_url:z.url(),attribution:z.string(),
  credits:z.string().optional(),source:z.url(),jobs:z.array(JobSchema).min(1)
});
export const ManifestSchema=z.strictObject({
  format:z.literal(JOB_FORMAT+' manifest'),
  files:z.array(z.strictObject({path:z.string(),sha256:z.string().regex(/^[0-9a-f]{64}$/),bytes:count})).min(1)
});
const common={
  format:z.literal(LAYOUT_FORMAT),job:id,job_url:z.url(),job_file:z.url(),tool:z.string().nullable(),
  configuration:z.strictObject({id:z.string(),mode:z.string().nullable()}),
  tested_on:z.iso.date().nullable(),run_by:z.string(),units,coordinates:z.string(),stock_used:count,
  efficiency_pct:z.number().min(0).max(100).nullable(),
  checks:z.array(z.strictObject({check:z.string(),passed:z.boolean(),detail:z.string().optional()}))
};
const part={part:count,name:z.string(),x:coord,length:size};
const phases=z.int().nonnegative().nullable();
export const LayoutSchema=z.union([
  z.strictObject({...common,bars:z.array(z.strictObject({bar:count,length:size,parts:z.array(z.strictObject(part)).min(1)})).min(1)}),
  z.strictObject({...common,
    guillotine:z.strictObject({cuttable:z.boolean(),phases,phases_per_sheet:z.array(phases),definition:z.string()}),
    sheets:z.array(z.strictObject({sheet:count,length:size,width:size,edge_trim:trim.optional(),
      parts:z.array(z.strictObject({...part,y:coord,width:size,rotated:z.boolean()})).min(1)})).min(1)})
]);
