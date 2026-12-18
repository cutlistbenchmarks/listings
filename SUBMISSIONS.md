# Contribute a cutting job or benchmark run

Choose one route per pull request. Fork this repository, create a JSON file at the path below, and open a pull request against main. Use a short lowercase filename with digits and hyphens. Add a new file for corrections and link to the earlier pull request. The limit is 512 KiB per submission.

**Everything you submit is public, including the pull request history.** Only submit data you can share under [CC BY 4.0](LICENSE-DATA.md). Remove customer identifiers, file paths, project names, credentials and confidential details before uploading.

## Propose a job

Anyone can propose a job. [Create a job proposal](https://github.com/cutlistbenchmarks/listings/new/main?filename=submissions%2Fjobs%2Fmy-job.json) in `submissions/jobs/my-job.json`. Rename the example and replace the sample data.

```json
{
  "format": "job-proposal/1",
  "licence": "CC-BY-4.0",
  "attribution": "Example Workshop",
  "origin": "Synthetic cabinet cutting list",
  "purpose": "Check narrow strips alongside repeated full-depth panels",
  "category": "sheet-rectangular-guillotine",
  "units": "mm",
  "stock": {"length": 2440, "width": 1220},
  "rules": {"kerf": 3.2, "rotation": "not allowed", "edge_trim": {"left": 10, "right": 10, "bottom": 5, "top": 5}},
  "parts": [
    {"length": 2100, "width": 580, "quantity": 4},
    {"length": 720, "width": 90, "quantity": 9}
  ]
}
```

Use one unlimited stock size. For rectangular sheets choose `sheet-rectangular-guillotine` or `sheet-rectangular-free`, and set rotation to `allowed` or `not allowed`. Trim is optional. For `linear` bars omit width, rotation and edge trim. Use `mm` or `none (whole numbers)`. Up to 1,000 rows and 10,000 pieces are supported.

Explain how the job was obtained, who should receive credit and why it adds useful coverage. For third-party data, include the original source, licence and any changes. Editors check rights, anonymity, feasibility, duplicates and suitability before assigning a public job ID. Proposing a job and benchmarking it are separate steps.

## Submit a vendor run

[Claim the product](README.md#claim-your-product) first. An approved maintainer can add `submissions/runs/PRODUCT-ID/run-name.json`. Use the listing folder name for PRODUCT-ID and the exact configuration mode from listing.yaml. Omit configuration when the listing has no modes.

Download corpus.json from Cut List Benchmarks. Use the original job IDs and unchanged inputs. The following illustration uses a fictional ID and two parts on a single sheet. Replace these with the published job and actual placements.

```json
{
  "format": "vendor-run/1",
  "licence": "CC-BY-4.0",
  "configuration": "Fast",
  "version": "2.1.0",
  "measured_on": "2026-12-01",
  "hardware": "Example CPU, 8 threads, 16 GB RAM, Linux",
  "settings": "Default settings, 30 second limit, seed 42",
  "timing_method": "Wall clock from API request until final layout received",
  "selection": "Every job in the selected test batch, one attempt each",
  "results": [
    {"job": "0123456789", "seconds": 1.27,
     "outcome": {"status": "completed", "placements": [
       [{"part": 1, "x": 10, "y": 5}, {"part": 2, "x": 10, "y": 600, "rotated": true}]
     ]}}
  ]
}
```

Each inner array represents one nonempty sheet or bar. Each placement references a 1-based part row. Include one placement per physical piece. Use the original units, with x along stock length and y along width from the bottom left of the full sheet. Omit y and rotated for bars.

Report full elapsed seconds for each attempt. Include failures and timeouts. For example, replace the outcome with `{"status":"timeout","reason":"30 second limit"}`. Use one attempt per job and up to 100 jobs per file. Describe the full selection and split larger batches into numbered files and separate pull requests.

## Check and review

The [schema index](schemas/index.json) lists the supported formats. See [job proposals](schemas/job-proposal-v1.schema.json) and [vendor runs](schemas/vendor-run-v1.schema.json) for the machine-readable definitions.

From the repository root with Node 24, run `npm ci --ignore-scripts` and `npm test`. To check a submission against an official corpus download, run the following with your paths.

```sh
npm run review -- submissions/jobs/my-job.json /path/to/corpus.json
```

GitHub checks file scope, format and vendor authority on pull requests. When the public corpus is enabled, it also checks for duplicate jobs or verifies submitted placements. A format-only check requires a separate editor check against the corpus before merge.

The checker derives stock use and efficiency from placements. It checks quantities, rotation, stock boundaries, trim, blade clearance and straight-cut separability where required. Geometry alone cannot verify the solver, its original input, machine constraints or timing. A merged submission is a public contribution awaiting editorial publication. It cannot change results or rankings. Editors review reproducibility and timing conditions separately.
