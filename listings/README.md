# Listings: one folder per tool

Each folder here is one tool's listing on cutlistbenchmarks.com. Makers edit their own folder by pull request.

```
listings/<tool-id>/
  listing.yaml     name, maker, website, type, platforms, categories, configurations, algorithms  (required)
  plans.yaml       plans: prices and limits (parts per job, optimisations per month, …)          (optional)
  machines.yaml    saws and CNC machines your tool can send work to                               (optional)
  features.yaml    values for features on the master list (reference/features.yaml)               (optional)
  reviews.yaml     verify or dispute a benchmark result                                            (optional)
  description.md   your own description, shown under "From the maker"                              (optional)
```

## What you can and cannot change

- **You can** correct your listing, plans, features and description, and verify or dispute any result for your tool.
- **You cannot** edit results. Benchmark figures come only from test runs. If you think one is wrong, add a `disputed` entry to `reviews.yaml` with your statement: it is shown next to the result until it is resolved.
- Change only your own folder. Pull requests that touch other folders are not merged.

## Claiming a listing

Follow the [claim guide](https://github.com/cutlistbenchmarks/listings#claim-your-product). Proof binds one product ID and one GitHub login to a domain chosen by the editors. Submit the claim before changing the listing. Open an issue if your project needs manual verification.

## Description

Use plain Markdown paragraphs and lists. Begin `description.md` with the following front matter and use the actual update date.

```yaml
---
author: maker
updated: 2026-12-18
---
```

## Formats

`listing.yaml` (the parts makers most often fill in)
```yaml
name: Example Optimizer
created: 2026-12-18
entrant: product                 # product · api (complete software, listed as tools) · open-source-solver · research (shown as algorithms)
kinds: [web, api, mcp]           # web · desktop · mobile · saw-integrated · api · mcp (an MCP server AI assistants can call) · plugin · library · cli
os: [windows, macos]             # windows · macos · linux · ios · android · web (web = runs in a browser)
platforms: [SketchUp]            # host software it runs inside, if any
categories: [sheet-rectangular-guillotine, sheet-rectangular-guillotine-beam-saw]   # types of calculation it supports
algorithms:                      # what it is built on; omit if you prefer not to say
  - id: packingsolver            # an ID from reference/ids.json
    used_for: Cutting diagrams
    categories: [sheet-rectangular-guillotine]   # omit = all of the above
    source: maker                # maker · public-repo · public-docs
```
Types of calculation: `linear`; `sheet-rectangular-guillotine` (and `-panel-saw`, `-vertical-panel-saw`, `-beam-saw`, `-table-saw` beneath it); `sheet-rectangular-free`; `sheet-irregular`; `roll-rectangular-guillotine`; `roll-rectangular-free`; `roll-irregular`.

`machines.yaml`
```yaml
- maker: homag                   # an id from reference/machine-makers.yaml; "generic" = any machine reading the format
  type: beam-saw                 # beam-saw · vertical-panel-saw · sliding-table-saw · cnc-router · cnc-drilling · edgebander · label-printer
  connection: file-export        # direct · file-export · via-other-software
  formats: [your format name]
  source: maker                  # maker · checked-by-us · public-docs
  source_url: https://example.com/docs/homag
  checked_on: 2026-12-18
```

`features.yaml`: values only for features on the master list (`reference/features.yaml`), of the type it states.
```yaml
kerf: { value: true, source: maker, checked_on: 2026-12-18 }
languages: { value: 12, source: maker, checked_on: 2026-12-18 }
```

`plans.yaml`
```yaml
- id: pro
  name: Pro
  source: maker                  # maker · checked-by-us · public-docs
  checked_on: 2026-12-18
  url: https://example.com/pricing
  prices:
    - { period: month, amount: 19, currency: GBP }
    - { period: year, amount: 190, currency: GBP }
  limits:                        # leave a limit out if it is not confirmed; never assume unlimited
    parts-per-job: 1000
    calculations: { value: 200, period: month }
    users: unlimited
  configurations: [Max]          # solver modes included in this plan
```
Limit types: `parts-per-job`, `part-sizes-per-job`, `stock-sizes-per-job`, `calculations`, `saved-projects`, `users`.

`reviews.yaml`
```yaml
- study: hard-jobs-2026-07
  job: 14c7139174        # the job id shown on the job page; "*" = every job in the study
  configuration: Max             # omit if your tool has one configuration
  status: verified               # verified · disputed
  on: 2026-12-18
  statement: Re-run on version 2027.1 with the published input; same result.
  evidence_url: https://example.com/our-rerun
```

Check your changes locally with `npm test`. It lists every problem with the file and field.
