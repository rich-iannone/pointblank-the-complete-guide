<p align="center">
  <a href="https://rich-iannone.github.io/pointblank-the-complete-guide/"><img src="images/readme/hero.png" width="860"
       alt="Pointblank: The Complete Guide to Data Validation in Python, by Richard Iannone, for Pointblank 1.5.0, beside a small validation report in which one step reaches the critical level"></a>
</p>

<p align="center">
  <a href="https://rich-iannone.github.io/pointblank-the-complete-guide/"><b>Read the book online</b></a> &nbsp;·&nbsp;
  <a href="https://rich-iannone.github.io/pointblank-the-complete-guide/01-intro.html">Start with Chapter 1</a> &nbsp;·&nbsp;
  <a href="https://rich-iannone.github.io/pointblank-the-complete-guide/appendix-reference.html">Which method do I need?</a>
</p>

Data goes wrong in lots of ways. A column fills up with nulls, a join duplicates rows, a feed
arrives half loaded, or a firmware update swaps latitude and longitude. This book shows how to
catch problems like these in Python with [**Pointblank**](https://github.com/posit-dev/pointblank).
It starts from a first validation step and builds toward plans that grade failures by severity,
report them to the people who own the data, follow quality from one run to the next, and run on
their own in pipelines.

Every example runs on data that is built into **Pointblank** or constructed in the text, and the
code for each one is shown in full. You can run each example, change it, and use it with your own
data. The emphasis throughout is on judgment: not only how to call a method, but when and why to
use it.

> **Work in progress.** The book is still being written and revised alongside new releases of
> **Pointblank**, so its chapters and examples may change.

## One plan, one report

The [financial services playbook](https://rich-iannone.github.io/pointblank-the-complete-guide/35-playbook-financial.html#the-validation-plan)
builds a day's feed of 252 card transactions with defects planted in it, then checks the feed with
this plan.

```python
plan = (
    pb.Validate(transactions, tbl_name="transactions", label="Daily transactions feed",
                thresholds=pb.Thresholds(warning=0.02, error=0.05, critical=0.10))
    .rows_distinct(columns_subset=["txn_id"], dimension="uniqueness")
    .col_vals_gt(columns="amount", value=0, dimension="validity")
    .col_vals_within_spec(columns="card", spec="credit_card", dimension="validity")
    .col_vals_in_set(columns="currency", set=["USD", "EUR", "GBP"], dimension="validity")
    .col_vals_in_set(columns="account", set=accounts_master, dimension="consistency")
    .col_sum_eq(columns="amount", value=control_total, tol=1, dimension="consistency")
    .interrogate()
)
```

<p align="center">
  <a href="https://rich-iannone.github.io/pointblank-the-complete-guide/35-playbook-financial.html#the-validation-plan"><img src="images/readme/ch35-transactions.png" width="760"
       alt="A validation report for the daily transactions feed, with six steps and the warning, error, and critical thresholds in its header. The first five steps each fail a few of the 252 rows, and the sum reconciliation passes."></a>
</p>

The report finds every planted defect. Both copies of the 2 duplicated transaction IDs fail the
uniqueness step, and the steps after it find 3 negative amounts, 4 card numbers that fail the Luhn
checksum, 5 unknown currency codes, and 3 references to an account that doesn't exist. The
reconciliation of the total passes. Yet no step reaches a threshold, because the worst failure rate
is 5 of 252, just under the warning level of 0.02. The chapter takes that as its next question. In
a transactions feed, every one of those rows is money that shouldn't be posted, so a threshold that
counts rows is often a better fit than one that measures a fraction of them.

## Reports from the book

Every report in the book is made by the code beside it when the book is rendered. Here are a few
of them.

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://rich-iannone.github.io/pointblank-the-complete-guide/45-playbook-logistics.html#day-two-a-firmware-update-swaps-the-coordinates"><img src="images/readme/ch45-swapped-coordinates.png"
           alt="A validation report of proof-of-delivery scans with three geospatial steps, two of which reach the critical level, and notes that explain the failing points"></a>
      <p><a href="https://rich-iannone.github.io/pointblank-the-complete-guide/45-playbook-logistics.html#day-two-a-firmware-update-swaps-the-coordinates"><b>Swapped coordinates</b></a> A parcel carrier's delivery scans on the day a
      firmware update swaps latitude and longitude at one depot. The country check fails 8 scans
      and reaches the critical level, and its note finds 6 of them inside the Netherlands with the
      coordinates swapped.<br>
      <sub><a href="https://rich-iannone.github.io/pointblank-the-complete-guide/45-playbook-logistics.html">Chapter 45, Playbook: Logistics &amp; Delivery</a></sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://rich-iannone.github.io/pointblank-the-complete-guide/23-data-ablation.html#reading-the-report"><img src="images/readme/ch23-ablation.png"
           alt="An ablation report with a row for each validation step, giving the model error without the rows the step fails and a verdict of helps, inconclusive, or hurts"></a>
      <p><a href="https://rich-iannone.github.io/pointblank-the-complete-guide/23-data-ablation.html#reading-the-report"><b>What a check is worth to a model</b></a> A model is trained
      without the rows that each check fails, and compared with one missing the same number of
      random rows. Removing air times recorded in hours helps, removing zero distances makes no
      clear difference, and removing flights longer than 2,500 miles hurts, because those flights
      are real.<br>
      <sub><a href="https://rich-iannone.github.io/pointblank-the-complete-guide/23-data-ablation.html">Chapter 23, Data Ablation</a></sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://rich-iannone.github.io/pointblank-the-complete-guide/18-quality-over-time.html#the-summary-report"><img src="images/readme/ch18-nightly-runs.png"
           alt="A summary report with a row for each of 12 nightly runs of an orders check, with the steps that passed and failed, a health score bar, and the warning level"></a>
      <p><a href="https://rich-iannone.github.io/pointblank-the-complete-guide/18-quality-over-time.html#the-summary-report"><b>Twelve nights of results</b></a> Every run of a nightly
      orders check is at the warning level, but the health score tells more. It holds near 99.5
      percent for eight nights, then a third step starts failing and the score falls to 98.55
      percent by the twelfth.<br>
      <sub><a href="https://rich-iannone.github.io/pointblank-the-complete-guide/18-quality-over-time.html">Chapter 18, Tracking Quality Across Runs</a></sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://rich-iannone.github.io/pointblank-the-complete-guide/17-quality-scoring.html#the-scorecard"><img src="images/readme/ch17-scorecard.png"
           alt="A scorecard with a health score of 99 percent and bars for the completeness, validity, and uniqueness scores"></a>
      <p><a href="https://rich-iannone.github.io/pointblank-the-complete-guide/17-quality-scoring.html#the-scorecard"><b>A score for each dimension</b></a> The steps of a plan are
      tagged with the quality dimension they measure, and the scorecard rolls them up into one
      health score and a score for each dimension.<br>
      <sub><a href="https://rich-iannone.github.io/pointblank-the-complete-guide/17-quality-scoring.html">Chapter 17, Data Quality Scoring</a></sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://rich-iannone.github.io/pointblank-the-complete-guide/10-comparing-tables.html#a-first-comparison"><img src="images/readme/ch10-comparison.png"
           alt="A table comparison of two versions of an accounts table, with a verdict of different, the columns that differ, the changed values, and the missing and extra rows"></a>
      <p><a href="https://rich-iannone.github.io/pointblank-the-complete-guide/10-comparing-tables.html#a-first-comparison"><b>Two versions of a table</b></a> Between two versions of a
      table of accounts, one account closed, one opened, one moved to a bigger plan, and one had
      its fee lowered. The comparison lines up the rows by key and shows each change.<br>
      <sub><a href="https://rich-iannone.github.io/pointblank-the-complete-guide/10-comparing-tables.html">Chapter 10, Comparing and Reconciling Tables</a></sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://rich-iannone.github.io/pointblank-the-complete-guide/16-reports-extracts.html#step-reports"><img src="images/readme/ch16-step-report.png"
           alt="A step report for a failing step, showing the two rows where column a is not less than 7, with the failing values in red"></a>
      <p><a href="https://rich-iannone.github.io/pointblank-the-complete-guide/16-reports-extracts.html#step-reports"><b>The rows behind a failure</b></a> A step report shows the
      rows that failed one step, in full, with the failing values in red. Here they are the 2 rows
      where column <code>a</code> isn't less than 7.<br>
      <sub><a href="https://rich-iannone.github.io/pointblank-the-complete-guide/16-reports-extracts.html">Chapter 16, Reports and Extracts</a></sub></p>
    </td>
  </tr>
</table>

## What's in the book

The book has 45 chapters in ten parts, followed by two appendices for reference.

| Part | What it covers | Chapters |
|---|---|---|
| **Foundations** | What data quality is, how a validation plan works, inspecting and profiling data, and quick checks during an analysis | 1. [Introduction](https://rich-iannone.github.io/pointblank-the-complete-guide/01-intro.html)<br>2. [Getting Started](https://rich-iannone.github.io/pointblank-the-complete-guide/02-getting-started.html)<br>3. [Inspecting & Profiling Your Data](https://rich-iannone.github.io/pointblank-the-complete-guide/03-inspecting-data.html)<br>4. [The Validation Workflow](https://rich-iannone.github.io/pointblank-the-complete-guide/04-validation-workflow.html)<br>5. [Validation in the Analysis Loop](https://rich-iannone.github.io/pointblank-the-complete-guide/05-analysis-loop.html) |
| **Building Validation Plans** | Checks on column values, aggregates, rows, and table structure, comparisons between tables, coded missing values, segments, custom rules, and geospatial data | 6. [Column Value Validations](https://rich-iannone.github.io/pointblank-the-complete-guide/06-column-validations.html)<br>7. [Aggregate Validations](https://rich-iannone.github.io/pointblank-the-complete-guide/07-aggregate-validations.html)<br>8. [Row and Completeness Validations](https://rich-iannone.github.io/pointblank-the-complete-guide/08-row-validations.html)<br>9. [Table Structure and Freshness](https://rich-iannone.github.io/pointblank-the-complete-guide/09-table-validations.html)<br>10. [Comparing and Reconciling Tables](https://rich-iannone.github.io/pointblank-the-complete-guide/10-comparing-tables.html)<br>11. [Missing Data and Coded Missingness](https://rich-iannone.github.io/pointblank-the-complete-guide/11-missing-data.html)<br>12. [Segmented Validation](https://rich-iannone.github.io/pointblank-the-complete-guide/12-segmented-validation.html)<br>13. [Advanced and Custom Validation](https://rich-iannone.github.io/pointblank-the-complete-guide/13-advanced-validation.html)<br>14. [Validating Geospatial Data](https://rich-iannone.github.io/pointblank-the-complete-guide/14-geospatial-data.html) |
| **Responding to Results** | Thresholds and actions, reports and extracts, quality scores, results followed across runs, and notifications | 15. [Thresholds and Actions](https://rich-iannone.github.io/pointblank-the-complete-guide/15-thresholds-actions.html)<br>16. [Reports and Extracts](https://rich-iannone.github.io/pointblank-the-complete-guide/16-reports-extracts.html)<br>17. [Data Quality Scoring](https://rich-iannone.github.io/pointblank-the-complete-guide/17-quality-scoring.html)<br>18. [Tracking Quality Across Runs](https://rich-iannone.github.io/pointblank-the-complete-guide/18-quality-over-time.html)<br>19. [Notifications and Observability](https://rich-iannone.github.io/pointblank-the-complete-guide/19-notifications-observability.html) |
| **AI-Assisted Validation** | Checks that a language model judges, and validation plans drafted with one | 20. [Semantic Validation with LLMs](https://rich-iannone.github.io/pointblank-the-complete-guide/20-semantic-validation.html)<br>21. [AI-Assisted Authoring](https://rich-iannone.github.io/pointblank-the-complete-guide/21-ai-authoring.html) |
| **Validating Data for Machine Learning** | Dataset splits and synthetic data, what each check is worth to a model, and checks on text, model scores, and retrieval corpora | 22. [Validating Training Data](https://rich-iannone.github.io/pointblank-the-complete-guide/22-training-data.html)<br>23. [Data Ablation](https://rich-iannone.github.io/pointblank-the-complete-guide/23-data-ablation.html)<br>24. [Text, Model-Scored, and RAG Checks](https://rich-iannone.github.io/pointblank-the-complete-guide/24-text-and-rag.html) |
| **Data Sources, Interfaces & Automation** | Data in DataFrames, files, and databases, and plans run from YAML, the command line, and an MCP server | 25. [Working with Data Sources](https://rich-iannone.github.io/pointblank-the-complete-guide/25-data-sources.html)<br>26. [YAML-Based Workflows](https://rich-iannone.github.io/pointblank-the-complete-guide/26-yaml-workflows.html)<br>27. [The Command-Line Interface](https://rich-iannone.github.io/pointblank-the-complete-guide/27-command-line.html)<br>28. [The MCP Server](https://rich-iannone.github.io/pointblank-the-complete-guide/28-mcp-server.html) |
| **Contracts, Standards & Pipelines** | Checks written once and reused, standards applied across a database, data contracts, and validation at the boundaries of a pipeline | 29. [Reusable Steps and Data Standards](https://rich-iannone.github.io/pointblank-the-complete-guide/29-steps-and-standards.html)<br>30. [Data Contracts](https://rich-iannone.github.io/pointblank-the-complete-guide/30-data-contracts.html)<br>31. [Validation Pipelines](https://rich-iannone.github.io/pointblank-the-complete-guide/31-pipelines.html) |
| **Test Data Generation** | Realistic synthetic data for tests and fixtures | 32. [Generating Synthetic and Test Data](https://rich-iannone.github.io/pointblank-the-complete-guide/32-test-data-generation.html) |
| **Clinical & Regulated Data** | Clinical trial data under the CDISC SDTM and ADaM standards, and the conformance checks for a submission | 33. [Validating Clinical Trial Data (CDISC SDTM & ADaM)](https://rich-iannone.github.io/pointblank-the-complete-guide/33-clinical-cdisc.html)<br>34. [CDISC Submission Conformance](https://rich-iannone.github.io/pointblank-the-complete-guide/34-cdisc-conformance.html) |
| **Industry Playbooks** | Complete workflows for eleven kinds of data, each ending with a second run in which something breaks | 35. [Financial Services & Fintech](https://rich-iannone.github.io/pointblank-the-complete-guide/35-playbook-financial.html)<br>36. [E-commerce & Retail](https://rich-iannone.github.io/pointblank-the-complete-guide/36-playbook-ecommerce.html)<br>37. [Data Engineering & Analytics Platforms](https://rich-iannone.github.io/pointblank-the-complete-guide/37-playbook-data-engineering.html)<br>38. [Healthcare & Life Sciences](https://rich-iannone.github.io/pointblank-the-complete-guide/38-playbook-healthcare.html)<br>39. [Real-World Evidence](https://rich-iannone.github.io/pointblank-the-complete-guide/39-playbook-rwe.html)<br>40. [Machine Learning & Feature Monitoring](https://rich-iannone.github.io/pointblank-the-complete-guide/40-playbook-ml-monitoring.html)<br>41. [Manufacturing & IoT Sensors](https://rich-iannone.github.io/pointblank-the-complete-guide/41-playbook-iot-sensors.html)<br>42. [Insurance & Actuarial](https://rich-iannone.github.io/pointblank-the-complete-guide/42-playbook-insurance.html)<br>43. [Public Sector & Official Statistics](https://rich-iannone.github.io/pointblank-the-complete-guide/43-playbook-public-sector.html)<br>44. [Marketing & Digital Analytics](https://rich-iannone.github.io/pointblank-the-complete-guide/44-playbook-marketing.html)<br>45. [Logistics & Delivery](https://rich-iannone.github.io/pointblank-the-complete-guide/45-playbook-logistics.html) |
| **Appendices** | Which method to use for a task, and a glossary | A. [Which Method Do I Need?](https://rich-iannone.github.io/pointblank-the-complete-guide/appendix-reference.html)<br>B. [Glossary](https://rich-iannone.github.io/pointblank-the-complete-guide/appendix-glossary.html) |

## Who it's for

This book is for people who work with data in Python and care about its quality. That includes
analysts building pipelines, data engineers running production systems, scientists who need their
research to be reproducible, and data stewards who look after data feeds.

Some familiarity with Python and with Polars or Pandas helps, but the book gives enough background
to get started. Much of it is about the thinking behind good validation, which applies whatever
tools you use. You can read it from start to finish, or go to the chapter or playbook that is
closest to your own data.

## Building the book

The book is a [Quarto](https://quarto.org) project, and every chapter runs its code when it is
rendered. The `Makefile` creates a virtual environment with the release of **Pointblank** that the
book documents, and registers a Jupyter kernel for it named `pointblank-book`, which every chapter
names in its front matter. The book's Quarto extensions need Quarto 1.11.9 or later. The `Makefile`
uses the `quarto` on your `PATH` if it's new enough, and otherwise the one that comes with
[Positron](https://positron.posit.co). To use another, set `QUARTO`, as in
`make render QUARTO=/path/to/quarto`.

```bash
make setup                               # create .venv and install the dependencies
make render                              # render the whole book to docs/
make preview                             # serve a live preview that updates on each save
make chapter CH=14-geospatial-data.qmd   # render a single chapter
```

## Contributing

Found a typo or an error? Have a suggestion for improvement? Please
[open an issue](https://github.com/rich-iannone/pointblank-the-complete-guide/issues) or submit a
pull request.

## License

The book is [free to read online](https://rich-iannone.github.io/pointblank-the-complete-guide/)
and is released under the [CC0 1.0 Universal](LICENSE) public domain dedication.
