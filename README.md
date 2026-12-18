# Cut List Benchmarks · software directory

Find a cut list optimizer, panel cutting tool or nesting solver. Open a listing to inspect the available records, check sources or suggest a correction. A missing record means we have no published data for that field.

[Claim your product](#claim-your-product) · [File formats](listings/README.md) · [Suggest a correction](https://github.com/cutlistbenchmarks/listings/issues/new)

[Propose a cutting job or submit a vendor run](SUBMISSIONS.md). Anyone can propose an anonymised job. Approved product maintainers can submit results for published jobs.

## Software and solvers

| Software | Available records |
| --- | --- |
| [Ardis](listings/ardis/) | [listing](listings/ardis/listing.yaml) · [features](listings/ardis/features.yaml) · [machines](listings/ardis/machines.yaml) |
| [Biesse OptiPlanner](listings/biesse-optiplanner/) | [listing](listings/biesse-optiplanner/listing.yaml) · [features](listings/biesse-optiplanner/features.yaml) · [machines](listings/biesse-optiplanner/machines.yaml) |
| [CutList Optimizer](listings/cutlistoptimizer/) | [listing](listings/cutlistoptimizer/listing.yaml) · [features](listings/cutlistoptimizer/features.yaml) |
| [CutOptim](listings/cutoptim/) | [listing](listings/cutoptim/listing.yaml) · [features](listings/cutoptim/features.yaml) |
| [Magi-Cut / Cut-Rite](listings/magicut/) | [listing](listings/magicut/listing.yaml) · [features](listings/magicut/features.yaml) · [machines](listings/magicut/machines.yaml) |
| [Mayer PC7000](listings/mayer-pc7000/) | [listing](listings/mayer-pc7000/listing.yaml) · [machines](listings/mayer-pc7000/machines.yaml) |
| [OpenCutList](listings/opencutlist/) | [listing](listings/opencutlist/listing.yaml) · [features](listings/opencutlist/features.yaml) |
| [OptiCut](listings/opticut/) | [listing](listings/opticut/listing.yaml) · [features](listings/opticut/features.yaml) |
| [OptiCutter](listings/opticutter/) | [listing](listings/opticutter/listing.yaml) · [features](listings/opticutter/features.yaml) |
| [PackingSolver](listings/packingsolver/) | [listing](listings/packingsolver/listing.yaml) |
| [SmartCut](listings/smartcut/) | [listing](listings/smartcut/listing.yaml) · [features](listings/smartcut/features.yaml) · [machines](listings/smartcut/machines.yaml) |

## How to read the data

The [feature definitions](reference/features.yaml) describe cutting rules such as grain direction, trim and manual part positioning. Machine records use the [beam saw brand register](reference/machine-makers.yaml). Check the source and date of each record before comparing editions.

Software makers can update listings and respond to benchmark results. Editors review submissions before importing merged changes into Cut List Benchmarks. The benchmark corpus and measured results are maintained separately on the main site.

## Claim your product

1. Sign in to GitHub. Find your folder in [listings](listings/) and your approved domain in [the domain register](reference/claim-domains.json). If the domain is missing or incorrect, open an issue with a link to the official product or project. Editors check the evidence before updating the register. Do not submit private documents or credentials.
2. Replace both placeholders in `cutlistbenchmarks-claim=PRODUCT-ID:github-login`. Use the folder name and your lowercase GitHub login without @. Publish that exact line as a TXT record on the registered domain or in `https://DOMAIN/.well-known/cutlistbenchmarks.txt` served directly over HTTPS. Keep the proof in place until approval.
3. In your product folder, open `listing.yaml` and click the pencil. Add the following block or replace the existing claim. Use today's date and your login.

```yaml
claim:
  status: claimed
  on: 2026-12-18
  maintainers: [github-login]
```

4. Propose only the claim in this first pull request. GitHub may prompt you to fork the repository. Open the pull request against main and check the validation result. An editor reviews the proof, account and product before merging.

For projects hosted on GitHub without their own domain, open an issue from a project maintainer account. Link to public evidence of control from the upstream project. Editors handle these claims and any changes to the approved accounts or domain separately.

## Update a listing

After approval, use the same GitHub account to edit a file in your product folder. Choose **Add file** to create an optional file. Use a separate pull request for each product. Describe the change and link to evidence. Use `source: maker` for manufacturer statements. Request editorial help to remove a whole file or change the product identity. Do not submit HTML, scripts, images or private customer details.

To verify or dispute a result, add a record to `reviews.yaml`. Include the public job ID, study, configuration and a statement. Editors check the result reference against the benchmark database. Reviews never replace measurements.

Anyone can suggest a correction through an issue. Include the product name, field and public evidence.

## Validation and licensing

[Browse the generated JSON Schemas](schemas/) or read the [schema index](schemas/index.json). Use the schema for your file in an editor. For description.md the schema covers front matter. Run validation as well to check relationships between records, placement rules and permissions where applicable.

Run `npm ci --ignore-scripts`, then `npm test` with Node 24. The site exports the [validation schema](scripts/lib/listing-schema.mjs), [supported values](reference/ids.json), [features](reference/features.yaml) and [machine brands](reference/machine-makers.yaml). Request new fields through an issue.

By submitting a contribution you confirm you can share it under the applicable licence. [CC BY 4.0](LICENSE-DATA.md) covers listing content, reviews and benchmark contributions. [MIT](LICENSE) covers validation code. Product names and trademarks belong to their respective owners.
