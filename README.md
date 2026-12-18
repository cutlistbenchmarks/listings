# Cut List Benchmarks · product listings

This repository holds product descriptions, features, pricing, machine support and manufacturer reviews for Cut List Benchmarks. The site editors review every submission. A merged change goes into the next site import. This repository contains no measured benchmark results.

[Find your product](listings/) · [File formats](listings/README.md) · [Request help or suggest a correction](https://github.com/cutlistbenchmarks/listings/issues/new)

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

Run `npm ci --ignore-scripts`, then `npm test` with Node 24. The site exports the [validation schema](scripts/lib/listing-schema.mjs), [supported values](reference/ids.json), [features](reference/features.yaml) and [machine brands](reference/machine-makers.yaml). Request new fields through an issue.

By submitting a contribution you confirm you can share it under the applicable licence. [CC BY 4.0](LICENSE-DATA.md) covers listing content and reviews. [MIT](LICENSE) covers validation code. Product names and trademarks belong to their respective owners.
