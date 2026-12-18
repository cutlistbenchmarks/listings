// Schema for the files vendors edit by pull request: listings/<brand>/*.yaml and algorithms/*.yaml.
// Strict: unknown keys are rejected, so a typo fails CI instead of silently vanishing.
// Results are NOT editable here. A maker can only verify or dispute a result (reviews.yaml).
import { z } from 'zod';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'use YYYY-MM-DD');
const id = z.string().regex(/^[a-z0-9-]+$/, 'lowercase letters, digits and hyphens');
const url = z.url({ protocol: /^https?$/ });
const factSource = z.enum(['maker', 'checked-by-us', 'public-docs']);
export const OS = ['windows', 'macos', 'linux', 'ios', 'android', 'web'];
const KINDS = ['web', 'desktop', 'mobile', 'saw-integrated', 'api', 'mcp', 'plugin', 'library', 'cli']; // mcp = an MCP server AI assistants can call

export const ListingSchema = (categories) =>
  z.strictObject({
    name: z.string().min(1),
    entrant: z.enum(['product', 'api', 'open-source-solver', 'research']).default('product'), // product and api are complete software: listed as tools
    maker: z.string().optional(),
    url: url.optional(),
    kinds: z.array(z.enum(KINDS)).default([]),
    os: z.array(z.enum(OS)).default([]), // operating systems it runs on; web = runs in a browser
    platforms: z.array(z.string()).default([]), // host software it runs inside, e.g. SketchUp
    pricing: z.enum(['free', 'freemium', 'paid', 'enterprise']).optional(),
    algorithms: z
      .array(z.strictObject({
        id, // algorithms/<id>.yaml
        used_for: z.string().optional(),
        categories: z.array(z.enum(categories)).optional(), // omit = every category the tool supports
        source: z.enum(['maker', 'public-repo', 'public-docs', 'unconfirmed']), // how we know; unconfirmed = not yet stated publicly by the maker or its code
        source_url: url.optional(),
        checked_on: date.optional(),
      }))
      .default([]),
    categories: z.array(z.enum(categories)).default([]), // what the maker says it supports
    configurations: z
      .array(z.strictObject({ mode: z.string().min(1), description: z.string().optional(), algorithm: id.optional(), categories: z.array(z.enum(categories)).optional() }))
      .default([]),
    claim: z
      .strictObject({ status: z.enum(['unclaimed', 'claimed']), on: date.optional(), maintainers: z.array(z.string()).default([]) })
      .default({ status: 'unclaimed', maintainers: [] }),
    operator_disclosure: z.string().optional(),
    created: date,
    created_note: z.string().optional(),
  });

/** listings/<brand>/machines.yaml: saws and CNC machines the tool can send work to. */
export const MachinesSchema = (makers, types) =>
  z.array(z.strictObject({
    maker: z.enum(makers),                 // reference/machine-makers.yaml; "generic" = any machine reading the format
    type: z.enum(types),
    connection: z.enum(['direct', 'file-export', 'via-other-software']),
    formats: z.array(z.string().min(1)).default([]),
    note: z.string().optional(),
    source: factSource,
    source_url: url.optional(),
    checked_on: date,
  }));

/** reference/features.yaml: the master feature list. */
export const MasterFeaturesSchema = (categories) =>
  z.strictObject({
    groups: z.record(id, z.strictObject({ label: z.string().min(1), sort: z.number().default(0) })),
    features: z.record(id, z.strictObject({
      group: id,
      label: z.string().min(1),
      description: z.string().optional(),
      type: z.enum(['boolean', 'choice', 'number', 'text']),
      unit: z.string().optional(),
      choices: z.array(z.string()).optional(),
      categories: z.array(z.enum(categories)).default([]),
    })),
  });

export const MachineMakersSchema = (types) =>
  z.record(id, z.strictObject({ name: z.string().min(1), url: url.optional(), types: z.array(z.enum(types)).default([]) }));

export const PlansSchema = (limitTypes) =>
  z.array(
    z.strictObject({
      id: id, // unique within the brand, e.g. pro
      name: z.string(),
      free: z.boolean().default(false),
      trial_days: z.number().int().nonnegative().optional(),
      url: url.optional(),
      notes: z.string().optional(),
      source: factSource,
      checked_on: date,
      prices: z
        .array(z.strictObject({ period: z.enum(['month', 'year', 'once', 'quote']), amount: z.number().nonnegative().optional(), currency: z.string().length(3).optional(), per: z.enum(['account', 'user', 'machine']).default('account'), note: z.string().optional() }))
        .default([]),
      limits: z
        .partialRecord(z.enum(limitTypes), z.union([z.literal('unlimited'), z.number().nonnegative(), z.strictObject({ value: z.number().nonnegative().optional(), unlimited: z.boolean().optional(), period: z.enum(['none', 'day', 'month', 'year']).default('none'), note: z.string().optional() })]))
        .default({}), // a limit not listed = not yet confirmed (never assumed unlimited)
      configurations: z.array(z.string()).default([]), // modes included, e.g. [Max]
    }),
  );

export const FeaturesSchema = (features) =>
  z.partialRecord(
    z.enum(features),
    z.strictObject({ value: z.union([z.boolean(), z.number(), z.string()]), plans: z.array(id).default([]), source: factSource, source_url: url.optional(), checked_on: date }),
  );

export const ReviewsSchema = z.array(
  z.strictObject({
    study: id,
    job: z.string(), // the job id shown on the job page, e.g. 14c7139174; "*" = every job of the study
    configuration: z.string().optional(), // mode, e.g. Max; omit for a brand with one configuration
    status: z.enum(['verified', 'disputed']),
    on: date,
    statement: z.string().optional(),
    evidence_url: url.optional(),
  }),
);

export const AlgorithmSchema = (categories) =>
  z.strictObject({
    name: z.string(),
    licence: z.enum(['open-source', 'proprietary']).optional(),
    licence_name: z.string().optional(),
    authors: z.string().optional(),
    url: url.optional(),
    source: z.string().optional(),
    fact_source: z.enum(['maker', 'public-docs', 'unconfirmed']).default('unconfirmed'),
    categories: z.array(z.enum(categories)).default([]),
    description: z.string().optional(),
    last_commit: date.optional(),
    verified_on: date.optional(),
  });

export const featureOk = (f, v) => f.type === 'boolean' ? typeof v === 'boolean' : f.type === 'number' ? typeof v === 'number' : f.type === 'choice' ? f.choices.includes(v) : typeof v === 'string';
export const ProfileSchema = z.strictObject({author:z.enum(['maker','site']),updated:date});
