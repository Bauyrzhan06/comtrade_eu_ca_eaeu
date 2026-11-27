# Tasks: from a static page to a production trade-data platform

One file, in order, from zero to production. Do the stages top to bottom and tick tasks off as you go.
Review base: commit `b29ce93` ("New design"). Line references point at `index.html` in that commit.

**Where the project is today**

- A static GitHub Pages site. `index.html` (367 lines) holds all CSS (lines 11–134) and all JS (lines 149–365) inline.
- `data/` is 47 MB of generated `.js` globals: `common.js` (1 MB, loaded on every visit), `ht.js` (3.9 MB), one `c_<code>.js` per importer (0.4–1.8 MB each).
- Data: UN Comtrade imports, HS6, 2024–2025, 35 importers (EU27 + KZ, UZ, KG, TJ, TM + RU, BY, AM). TJ, TM, RU and BY are mirror data.
- No README, no pipeline code (the page mentions `3_build_site.py` at `:362`, but it is not in the repo), no tests, no CI.

That is small data with no engineering around it. The work below turns it into a platform a data-engineering recruiter can read in 30 seconds.

---

## Stage 1: Goal and definition of done

**Why:** without a finish line the project never ships, and unfinished projects do not go on a CV.

**Goal:** a trade-analytics data platform on UN Comtrade + CEPII BACI (all countries, 2012 onward, HS6), with a bilingual dashboard for the EU, Central Asia and the EAEU on top, refreshed automatically every month at zero cost.

The whole project is done when all of these are true:

- [ ] `git clone` + `make setup && make data-sample && make test && make dev` works on a clean machine in under 10 minutes.
- [ ] The lakehouse holds the full scope (all reporters, 2012+, both flow directions) in bronze/silver/gold Parquet, and the real row count and size are written in the README.
- [ ] One orchestrated pipeline builds everything; a rerun of the same period changes nothing (idempotent); a new period reprocesses only its own partitions (incremental).
- [ ] Data-quality gates fail the build on bad data, and the last quality report is published.
- [ ] The site is modular TypeScript, loads under 300 KB on first visit, scores Lighthouse >= 90 for performance and accessibility, and every view has a shareable URL.
- [ ] At least two analyses are published as notebook + site page, each with one clear finding.
- [ ] CI runs lint + tests on every PR; merge to `main` deploys; a scheduled job refreshes data monthly without manual steps.
- [ ] Production has monitoring (failed-run alert, freshness badge, uptime check), a tested rollback and a runbook.
- [ ] README, architecture doc, methodology doc and a public write-up exist, and every number on the CV can be traced to a file in the repo.

**Done when:** this checklist is copied into the README as the project status and every box is ticked.

---

## Stage 2: Project structure and code rules

**Why:** one 367-line file with dense one-liner JS cannot be tested, reviewed or extended; structure is the first thing a reviewer looks at.

**Rule zero: do not keep everything in one file.** Target layout:

```
.
├── pipeline/                      # Python package: all data code
│   ├── sources/                   # download only, no business logic
│   │   ├── baci.py                # CEPII BACI yearly zip -> bronze
│   │   ├── comtrade.py            # Comtrade API client, retries, rate limit
│   │   └── reference.py           # country codes, HS nomenclature, concordances
│   ├── transforms/
│   │   ├── bronze.py              # raw -> Parquet as-is + load metadata
│   │   ├── silver.py              # typed, deduplicated, one schema
│   │   └── gold/                  # one module per gold table
│   │       ├── market_totals.py
│   │       ├── market_partner.py
│   │       ├── market_product.py
│   │       └── completeness.py
│   ├── quality/                   # schemas and checks (Stage 6)
│   ├── export/site_json.py        # gold -> small JSON files for the site
│   ├── orchestration/             # Dagster assets, jobs, schedules
│   ├── bench/                     # Spark vs DuckDB vs Polars benchmark
│   ├── config.py                  # paths, years, groups; reads .env
│   └── cli.py                     # single entry point: `python -m pipeline ...`
├── tests/
│   ├── fixtures/                  # tiny sample: 3 reporters x 2 years x ~50 HS6
│   ├── unit/                      # one test file per transform module
│   └── quality/                   # checks must fail on deliberately broken data
├── web/
│   ├── index.html                 # markup only: no <style>, no inline <script>
│   ├── src/
│   │   ├── main.ts                # bootstrap only
│   │   ├── router.ts              # hash <-> state
│   │   ├── state.ts               # typed state + subscribe
│   │   ├── views/                 # overview.ts, market.ts, product.ts, search.ts, analysis.ts
│   │   ├── components/            # table.ts, barCell.ts, yearSwitch.ts, rail.ts, chart/*.ts
│   │   ├── lib/                   # api.ts (fetch + cache), format.ts, csv.ts, search.ts, debounce.ts
│   │   ├── i18n/                  # ru.ts, en.ts, index.ts
│   │   └── types.ts               # shapes of the JSON files
│   ├── styles/                    # tokens.css, base.css, layout.css, components.css
│   ├── tests/                     # Vitest unit tests
│   ├── e2e/                       # Playwright
│   └── public/                    # favicon, static assets
├── notebooks/                     # one notebook per analysis, outputs cleared
├── docs/                          # architecture.md, methodology.md, runbook.md, adr/
├── infra/                         # docker-compose.yml, Dockerfiles
├── .github/workflows/             # ci.yml, deploy.yml, refresh.yml, freshness.yml
├── Makefile
├── pyproject.toml
├── .env.example
├── .pre-commit-config.yaml
└── README.md
```

Tasks:

- [ ] Create the tree above; move `index.html` to `web/` and keep the old page working until Stage 8 replaces it.
- [ ] Add `data/`, `lake/`, `.env`, `node_modules/`, `dist/`, `.venv/` to `.gitignore`. Remove the 47 MB `data/` from the index with `git rm -r --cached data` once CI can rebuild it (Stage 11). Never commit generated data again.
- [ ] One responsibility per file. `sources/` only downloads, `transforms/` only transforms, `views/` only render, `lib/` has no DOM access except `csv.ts`.
- [ ] No inline CSS or JS in HTML. No `style="..."` attributes (today at `:241`, `:310`, `:325`) and no `!important` (today at `:123`).
- [ ] Soft limit of ~300 lines per file. A longer file is a signal to split it, not a hard error.
- [ ] No one-letter data keys in code. The compact arrays (`P[p][1+y]`, `H[r[0]]`) are decoded once in `web/src/lib/api.ts` into typed objects.
- [ ] Web: Prettier + ESLint (`typescript-eslint`, strict), `tsconfig.json` with `"strict": true`.
- [ ] Python: `ruff check`, `ruff format`, `mypy --strict` on `pipeline/`. Type hints on every function.
- [ ] `pre-commit` hooks: ruff, mypy, prettier, eslint, `gitleaks` (blocks committed secrets), `check-added-large-files --maxkb=500`.
- [ ] Conventional commits (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `ci:`), small and focused, one logical change each.
- [ ] Branch + PR for every change, even solo: `feat/silver-layer`, `fix/eaeu-groups`. Protect `main`: no direct pushes, CI must pass. The PR history is part of the portfolio.
- [ ] Record each big tool choice as a short ADR in `docs/adr/` (`0001-dagster-over-airflow.md`, `0002-parquet-layout.md`, ...): context, options, decision, consequences. Half a page each.

**Done when:** the tree exists, `pre-commit run --all-files` passes, `main` is protected, and no file in `web/src` or `pipeline/` is over ~300 lines.

---

## Stage 3: Dev environment

**Why:** a project that only runs on the author's laptop is not reproducible, and reproducibility is the core of data engineering.

- [ ] `pyproject.toml` managed with `uv` (Python 3.12, committed `uv.lock`). Dependency groups: `core` (duckdb, polars, pyarrow, pandera, httpx, tenacity), `spark` (pyspark), `orchestration` (dagster, dagster-webserver), `dev` (pytest, pytest-cov, ruff, mypy, pre-commit).
- [ ] `web/package.json` with Node 22 LTS (pin in `.nvmrc`), Vite, TypeScript, Vitest, Playwright, ESLint, Prettier. Commit `package-lock.json`.
- [ ] `Makefile` with these targets, each one line that calls the real tool:

  | Target | What it does |
  |---|---|
  | `make setup` | `uv sync --all-groups`, `npm ci` in `web/`, `pre-commit install` |
  | `make data-sample` | builds bronze -> gold -> site JSON from `tests/fixtures/` in under 1 minute |
  | `make data` | full pipeline for the configured years |
  | `make test` | `pytest` + `vitest run` |
  | `make lint` | ruff, mypy, eslint, prettier check |
  | `make dev` | Vite dev server on the current site JSON |
  | `make build` | production build into `web/dist/` |
  | `make e2e` | Playwright against `vite preview` |
  | `make bench` | benchmark from Stage 5 |

- [ ] `.env.example` with every variable and a comment, no real values: `COMTRADE_API_KEY`, `LAKE_ROOT=./lake`, `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `YEAR_FROM=2012`.
- [ ] `pipeline/config.py` reads the environment in one place (pydantic-settings). No `os.environ` calls anywhere else, no hard-coded paths.
- [ ] `infra/docker-compose.yml` for the local stack: `pipeline` (Python + Java 17 for Spark local mode), `dagster` (webserver + daemon on port 3000), `web` (Vite on 5173), with `./lake` mounted as a volume. `docker compose up` must bring up the Dagster UI and the site.
- [ ] Spark runs in local mode (`local[*]`) inside the `pipeline` container. A multi-node Spark cluster on one laptop adds nothing; say so in an ADR.

**Done when:** a fresh clone reaches a running site on sample data with `make setup && make data-sample && make dev`, and `docker compose up` does the same without a local Python or Node.

---

## Stage 4: Data scale-up

**Why:** 35 importers x 2 years is small data; the "big data" claim needs a source with hundreds of millions of rows.

Two sources with different jobs:

| Source | Role | Shape |
|---|---|---|
| CEPII BACI | history, all countries | yearly, bilateral, HS6; one reconciled flow per exporter-importer-product; value in thousand USD, quantity in tonnes; free, registration-free download |
| UN Comtrade API | latest periods and monthly data | reporter-declared imports and exports, monthly and annual; free tier is rate-limited and needs a key |

- [ ] **BACI download** in `pipeline/sources/baci.py`: fetch the HS12 edition (covers 2012 onward) as yearly files, verify checksum/size, store untouched under `lake/bronze/baci/`. Record the BACI release version in metadata; a new release revises old years.
- [ ] Record the real numbers after the first load: rows per year, total rows, bytes as CSV and as Parquet. Expect roughly 10M+ rows per year; the "200M+" figure applies to the full 1995+ HS92 edition. Use only the numbers you measured.
- [ ] **Stretch:** also load the HS92 edition (1995+) to reach 200M+ rows for the benchmark in Stage 5.
- [ ] **Comtrade client** in `pipeline/sources/comtrade.py`: key from `COMTRADE_API_KEY`, one request per reporter x period x flow, exponential backoff with `tenacity`, a request budget that stops before the daily quota (check the current free-tier limits on the Comtrade developer portal and put them in `config.py`), and a local cache keyed by request parameters so reruns cost zero calls.
- [ ] **Scope:** all years >= 2012, all reporters, imports and exports. BACI gives both directions from one table (exporter `i`, importer `j`); Comtrade is fetched for flow codes `M` and `X`. The site still focuses on EU, CA and EAEU, but the platform holds the world.
- [ ] **Monthly data** from Comtrade for the 35 focus markets, at least 2019 onward. BACI is annual only, so completeness checks, anomaly detection and forecasting depend on this.
- [ ] **Reference data** in `pipeline/sources/reference.py`: ISO/M49 country codes (BACI and Comtrade both use numeric codes, with a few differences to map), HS6 names in English, HS6 names in Russian (6-digit level of the EAEU ТН ВЭД), HS chapter/heading names.
- [ ] **HS concordance.** Comtrade 2024–2025 arrives in HS 2022, BACI HS12 in HS 2012. Load the UN Statistics Division correlation tables and convert everything in silver to one revision (HS 2012). Document how 1:n splits are handled in `docs/methodology.md`.
- [ ] **Source precedence rule**, written down and tested: for a given year use BACI when the year is covered by the current BACI release; otherwise use Comtrade. Never sum the two.
- [ ] Keep the current classification (industry / sub-industry "СВОД", `IND` and `SUB` in `data/common.js`) as a reference table with a documented origin.
- [ ] Licences: note the BACI licence (Etalab Open Licence 2.0, attribution required) and the Comtrade terms of use in the README. Do not republish raw files; publish aggregates.

**Done when:** bronze holds BACI 2012+ for all countries plus Comtrade for the latest periods, a rerun downloads nothing, and the measured row counts are in `docs/architecture.md`.

---

## Stage 5: Lakehouse and processing

**Why:** medallion layers, partitioned Parquet and a measured engine choice are exactly what data-engineering interviews ask about.

- [ ] **Layout** under `LAKE_ROOT`:

  | Layer | Path | Contents | Partitioning |
  |---|---|---|---|
  | bronze | `bronze/<source>/year=YYYY/` | raw data as downloaded, converted to Parquet, plus `_ingested_at`, `_source_file` | `year` |
  | silver | `silver/trade_flows/` | one schema for all sources, typed, deduplicated, HS 2012, USD | `year`, `reporter` |
  | gold | `gold/<table>/` | aggregates the site and analyses read | `year` |

- [ ] **Silver schema** (one table, documented in `docs/architecture.md`): `year int16`, `month int8 null`, `reporter int16`, `partner int16`, `flow enum('M','X')`, `hs6 string(6)`, `value_usd double`, `qty_tonnes double null`, `source enum('baci','comtrade')`, `is_mirror bool`. Primary key: `(year, month, reporter, partner, flow, hs6, source)`.
- [ ] Parquet with zstd compression, files of 128–512 MB, sorted by `hs6` inside a partition. No partition with thousands of tiny files: check with `duckdb -c "select count(*) from glob('lake/silver/**/*.parquet')"`.
- [ ] **PySpark** for the heavy steps in `pipeline/transforms/`: bronze -> silver over all years, HS concordance join, mirror-data reconciliation, the big gold aggregations. Broadcast the small reference tables; check the plan with `.explain()` and note one optimisation you made.
- [ ] **DuckDB / Polars** for everything local and incremental: single-year rebuilds, the monthly refresh, tests, notebooks, the site export.
- [ ] **Gold tables:** `market_totals` (reporter, year, flow), `market_partner`, `market_product` (HS6), `market_partner_product`, `product_markets`, `monthly_flows`, `completeness` (months reported per reporter and year), `mirror_gap` (reporter imports vs partner exports).
- [ ] Unlike today's top-30 cut (`:278`), gold keeps all rows; the top-N limit is applied only in the site export.
- [ ] **Optional:** store silver as Delta Lake (`delta-spark`) or Iceberg for schema evolution, `MERGE` upserts and time travel. Only do this if you can explain in an interview what it buys over plain Parquet here.
- [ ] **Benchmark** in `pipeline/bench/`: the same silver -> gold job (`market_partner_product` aggregation plus the reference joins) in Spark, DuckDB and Polars on 1, 5 and 10+ years. Three runs each, take the median. Record wall time, peak memory (`/usr/bin/time -l` on macOS, `-v` on Linux) and machine specs. Fill this table and put it in the README:

  | Years | Rows | Spark (s / GB) | DuckDB (s / GB) | Polars (s / GB) |
  |---|---|---|---|---|
  | 1 | | | | |
  | 5 | | | | |
  | 10+ | | | | |

- [ ] Write two or three sentences under the table: which engine won at which size, where one ran out of memory, and what you would choose for 10x the data. An honest "DuckDB won on one machine" is a better answer than pretending Spark was needed.

**Done when:** `make data` builds all three layers for 2012+, the gold tables answer every query the site needs, and the benchmark table has real numbers.

---

## Stage 6: Orchestration and data quality

**Why:** a script run by hand is not a pipeline; scheduling, incremental loads and quality gates are the difference.

- [ ] **Orchestrator: Dagster** (alternative: Airflow; write the choice in an ADR). One job, modelled as assets: `bronze_baci`, `bronze_comtrade`, `reference` -> `silver_trade_flows` -> gold tables -> `quality_report` -> `site_json`.
- [ ] **Partitions:** yearly partitions for BACI, monthly for Comtrade. Backfill = materialise a range of partitions from the Dagster UI or CLI.
- [ ] **Incremental:** a run for period P reads and writes only the partitions of P and the gold partitions that depend on it. Prove it with a test that checks file modification times of other partitions.
- [ ] **Idempotent:** partition overwrite, never append. Running the same period twice leaves identical row counts and checksums; add this as a test.
- [ ] **Schedule:** monthly, a few days after the Comtrade release window. Retries with backoff on source assets only.
- [ ] The same assets must run without the Dagster daemon via `python -m pipeline run --period 2025-10`, because CI uses that path (Stage 11).
- [ ] **Quality gates** in `pipeline/quality/` with pandera schemas plus SQL checks in DuckDB (alternatives: Great Expectations, dbt tests). The build fails when:
  - the schema or a dtype differs from the contract;
  - a primary-key column is null or the key is duplicated;
  - `value_usd` or `qty_tonnes` is negative;
  - a reporter's total (partner = World) differs from the sum of its partners by more than 0.5%;
  - a market's yearly total drops more than 50% year over year without an entry in `quality/known_exceptions.yml`;
  - an HS6 code is missing from the reference table, or a country code has no name;
  - the latest year of a reporter has fewer than 12 months reported and is not flagged as partial in `gold/completeness`;
  - row count of a partition falls more than 20% against the previous run of the same partition.
- [ ] Checks run between layers, so bad silver never reaches gold. A failed check stops the run before `site_json`; the live site keeps the last good data.
- [ ] Publish the last quality report as `quality.json` and show it on a "Data quality" page on the site (checks run, passed, warnings).
- [ ] **Optional: dbt for gold.** `dbt-duckdb` project with the gold tables as SQL models, `unique` / `not_null` / `relationships` tests, and `dbt docs generate` published as a lineage page linked from the README.

**Done when:** one command or one click materialises a new month end to end, a second run is a no-op, and a deliberately corrupted fixture fails the build with a readable message.

---

## Stage 7: Fix the known bugs and data issues

**Why:** these are real defects found in review; each one is a small PR with a test, which makes a clean commit history.

Data issues (fix in the pipeline):

- [ ] **EAEU membership.** In `data/index.js` each market has one group `g`; KZ and KG are tagged only `ca`, so the EAEU section shows 3 of 5 members (RU, BY, AM). Change to a list (`groups: ["ca", "eaeu"]`) in the reference table, the export and the rail filter (`:194`).
- [ ] **2025 completeness.** Nothing checks how many months of 2025 each reporter has published, so a 2024 -> 2025 delta can compare 12 months with 9. Use `gold/completeness`; show a "partial year: N of 12 months" note and compare like-for-like months.
- [ ] **Mirror markets** (TJ, TM, RU, BY): keep the note from `:247`, and add which partners did not report, since that sets how far the estimate is from reality.
- [ ] **HS names are English only** while the UI is Russian; search by Russian words finds only sub-industry names (`:305`, hint text at `:311`). Add Russian HS6 names from the reference data.
- [ ] **Methodology note** on the site: CIF vs FOB, mirror data, HS revision, source per year, last update date.

Code bugs (fix during the web rewrite, add a Vitest case for each):

- [ ] `:357` `fromHash` keeps only the view name; market, year, partner and product are lost on refresh, Back and share. Fixed by the router in Stage 8.
- [ ] `:360` the search re-renders the whole page on every keystroke. Debounce by 200 ms.
- [ ] `:356` `renderRail()` is called twice when the view falls back to overview.
- [ ] `:242` both branches of `total>=prevT?'на ':'на '` are identical; the comparison year is also hard-coded as 2024.
- [ ] `:261` click resets `state.filter`, Enter does not; one handler for both.
- [ ] `:265` `pct(P[k][1+y]/mkt)` prints `NaN%` when the market total is 0; guard like `:245` does.
- [ ] `:152`, `:172` years are hard-coded (`YEARS=[2024,2025]`, `yi`), as are the "2024"/"2025" column headers. Read the year list from the data.
- [ ] `:363` dead no-op `if`; `:362` error text points at a script that is not in the repo.
- [ ] `:295` the CSV export contains only the top-30 list, while the button suggests the full table.

CSS and markup:

- [ ] Two themes are stacked: the original (lines 12–106) and an override with `:root:root:root` at `:108`. Merge into one set of tokens in `web/styles/tokens.css`.
- [ ] Dark mode is effectively dead: the dark tokens at `:17`–`:26` are always beaten by the `:108` override. Either implement dark mode properly on the merged tokens or delete it.
- [ ] PT Sans / PT Serif are still downloaded (`:10`) but no longer used (`:111` switches everything to Inter). Remove the request; self-host Inter as a subset `woff2`.
- [ ] Clickable `<a>` without `href` (`:191`, `:198`, `:240`, `:313`, `:324`) and clickable `<tr>` (`:218`, `:261`, `:287`, `:336`). The "Все рынки" link at `:191` has no key handler, so keyboard users cannot reach it. Use real `<a href="#/...">` and `<button>`.

**Done when:** every item above has a merged PR, and each code bug has a test that fails on the old behaviour.

---

## Stage 8: Web rewrite

**Why:** the site is the product a recruiter clicks first; it must be fast, shareable, bilingual and built like real front-end code.

- [ ] Record the **baseline first**: Lighthouse scores, bytes transferred on first load, time to interactive on throttled "Fast 4G", for the current site. Save to `docs/perf.md`. Repeat after the rewrite and keep both columns.
- [ ] **Vite + TypeScript**, no framework needed. Port the code view by view into the Stage 2 layout; `index.html` keeps only the shell markup and one `<script type="module" src="/src/main.ts">`.
- [ ] **State and router.** `state.ts` holds a typed state object; `router.ts` serialises it to the hash and back. Routes:
  - `#/` overview, `#/market/398/2025?p=12`, `#/product/870380/2025?m=398`, `#/search?q=wine`, `#/analysis/network`, `#/about`.
  - Refresh, Back/Forward and a pasted link restore the exact view. Language goes in the URL too (`&lang=en`).
- [ ] **Data as JSON + `fetch()`** instead of `window.*` globals. `lib/api.ts` caches in memory and shows a loading and an error state. Round values to whole USD thousands.
- [ ] **Split the data** so the first load stays small:
  - `meta.json` (years, groups, last update, completeness) and `markets.json` for the overview;
  - `market/<code>.json` per market, loaded on demand;
  - product data split by HS chapter (`product/ch87.json`) instead of the 3.9 MB `ht.js`;
  - search index split by chapter or prefix, loaded on first focus of the search box, not at start (replaces the 1 MB `common.js`).
- [ ] **Performance targets:** first load under 300 KB transferred (HTML + CSS + JS + data), Lighthouse >= 90 for performance and accessibility on mobile, no layout shift when data arrives. Enforce in CI with `@lhci/cli` (Stage 11).
- [ ] **Charts** (ECharts or Observable Plot, imported per chart so they are code-split):
  - treemap for "Что везут" (industry -> sub-industry -> HS6);
  - year-over-year bars for partners and products;
  - multi-year trend lines per market, partner and product (now that there are 10+ years);
  - network graph for the Stage 9 analysis.
  - Every chart has a table fallback and a text summary for screen readers.
- [ ] **RU/EN switch.** All UI strings in `i18n/ru.ts` and `i18n/en.ts` (typed keys, the build fails on a missing key). Country names and HS names in both languages. Number and currency formatting through `Intl.NumberFormat` with the active locale.
- [ ] **Search:** debounced 200 ms, works on code prefix and on words in both languages, results as real links. Run it in a Web Worker if typing drops frames with the full index.
- [ ] **CSV export on every table and chart**, containing the full data behind the view, not the visible top-N. File names include market, year and language.
- [ ] **Accessibility:** real links and buttons, tables with `<caption>` and `scope`, visible focus, `aria-live` for loading states, contrast >= 4.5:1, full keyboard path through overview -> market -> product. Check with `@axe-core/playwright`.
- [ ] Keep the mobile layout working at 360 px; test in Playwright with a mobile viewport.

**Done when:** the old `index.html` is gone, all views run from typed modules, a copied URL reopens the same view in another browser, and `docs/perf.md` shows before/after with the targets met.

---

## Stage 9: Analytics and ML

**Why:** pipelines show you can move data; one sharp finding shows you can think with it, and it is what people remember from an interview.

Pick 2–3. Each one is a notebook in `notebooks/`, a reusable module in `pipeline/analytics/`, a gold table and a page on the site.

- [ ] **Re-export / trade diversion** (strongest story for this region). For each HS6 and each CA/EAEU country: imports from the EU jumped after 2022 while that country's exports of the same HS6 to a third market rose in the same period. Score = co-movement of the two series against a 2017–2021 baseline; rank goods and routes. State the limits clearly: correlation, not proof.
- [ ] **Trade network analysis.** Countries as nodes, flows as weighted directed edges (NetworkX, or GraphFrames on Spark for the full graph). PageRank, betweenness and community detection per year; show how the position of KZ, KG, AM, UZ changed from 2019 to the latest year.
- [ ] **Mirror-data discrepancy.** Reporter imports vs partner exports per country pair and HS6 from raw Comtrade (BACI is already reconciled, so it cannot be used for this). Flag pairs with large, persistent gaps; discuss CIF/FOB, re-exports and misreporting as explanations.
- [ ] **Anomaly detection** on monthly flows: STL decomposition residuals or Isolation Forest per market x chapter. Evaluate on a few hand-labelled known events (2020 lockdowns, 2022 sanctions).
- [ ] **Forecasting** imports per market and chapter 12 months ahead: seasonal-naive baseline vs LightGBM or Prophet, rolling-origin backtest, MAPE/sMAPE table. A model that does not beat the baseline is reported as such.

For each analysis you pick:

- [ ] Question, method, result, limits: four short sections in the notebook, repeated on the site page.
- [ ] One chart that carries the finding and one sentence that states it with a number.
- [ ] Notebook runs top to bottom from gold tables via `make notebooks` (papermill or `jupyter nbconvert --execute`); outputs are cleared before commit (`nbstripout`).

**Done when:** at least two analyses are live on the site, each with a reproducible notebook and a one-sentence finding you can say out loud in an interview.

---

## Stage 10: Testing

**Why:** tests are what lets a monthly unattended job change production data safely.

- [ ] **Fixture dataset** in `tests/fixtures/`: 3 reporters (one mirror market), 2 years, ~50 HS6 codes, a few thousand rows, hand-checked totals, under 1 MB, committed. `make data-sample` uses the same files.
- [ ] **pytest for every transform:** one test module per file in `pipeline/transforms/`. Cover dedup, type casts, HS concordance (including a 1:n split), group membership (KZ in both `ca` and `eaeu`), source precedence, mirror flag, partial-year handling.
- [ ] **Spark tests** on a session-scoped local `SparkSession` fixture; assert that Spark, DuckDB and Polars implementations of the same gold job return identical results on the fixture.
- [ ] **Data-quality tests:** for each gate in Stage 6, one broken fixture that must fail it and one clean fixture that must pass.
- [ ] **Idempotency and incrementality tests** from Stage 6.
- [ ] **Contract test** between pipeline and site: the JSON files produced by `export/site_json.py` validate against JSON Schemas generated from `web/src/types.ts` (or the other way round); a schema change breaks CI instead of the site.
- [ ] **Vitest** for web logic with no DOM: `router` (parse/serialise round trip for every route), `format` (money, percent, zero and negative), `search`, `csv` (escaping, BOM), `i18n` (no missing keys), and one test per bug from Stage 7.
- [ ] **Playwright e2e smoke** against the production build on fixture data: overview loads; open a market; change year and partner; reload and see the same view; search for a code; open a product; download a CSV and check its header; switch language; `axe` finds no serious violations. Desktop and mobile viewports.
- [ ] **Coverage:** `pytest --cov=pipeline --cov-fail-under=80`; Vitest coverage >= 80% for `web/src/lib` and `router.ts`. Views are covered by e2e, not by a percentage.
- [ ] Source clients are tested against recorded responses (`pytest-recording` / `respx`), never against the live API in CI.

**Done when:** `make test && make e2e` is green locally in under 5 minutes and coverage thresholds are enforced.

---

## Stage 11: CI/CD

**Why:** automation is the proof that the pipeline works without its author.

- [ ] **`ci.yml`: on every PR.** Jobs in parallel: `lint-python` (ruff, mypy), `test-python` (pytest + coverage on fixtures, includes a local-mode Spark test), `lint-web` (eslint, prettier, `tsc --noEmit`), `test-web` (vitest), `e2e` (build site on fixture data, Playwright, Lighthouse CI with the Stage 8 budgets). Cache `uv` and `npm`. Target: under 10 minutes.
- [ ] **`deploy.yml`: on merge to `main`.** Download the current site JSON (Stage 12 storage), `make build`, deploy. Uses a GitHub `production` environment so secrets are scoped to it.
- [ ] **`refresh.yml`: scheduled monthly** (`cron`, plus `workflow_dispatch` with a `period` input for manual reruns). Steps: pull the needed gold partitions -> fetch new Comtrade periods -> rebuild affected silver/gold partitions with DuckDB -> quality gates -> export site JSON -> upload gold + JSON -> trigger deploy.
- [ ] `concurrency` group on `refresh.yml` and `deploy.yml` so two runs never overlap.
- [ ] GitHub disables scheduled workflows after 60 days without repository activity. Note this in the runbook and add a monthly calendar reminder, or let the refresh job commit the updated `docs/data-status.md`.

Be realistic about runner limits:

- [ ] Plan for about 7 GB RAM and 14 GB free disk on a hosted runner (public repositories may get more; do not depend on it). The full historical Spark backfill does not run there.
- [ ] **Historical backfill runs once, outside CI:** on your own machine via `make data`, or on a free option (Kaggle or Colab notebook, a cloud free-tier VM, university cluster). Upload the resulting silver/gold Parquet to object storage.
- [ ] **The monthly job is incremental and uses DuckDB:** it touches one or two periods, streams Parquet with a memory limit (`SET memory_limit='4GB'`), and publishes only gold and site JSON. It must finish in under 30 minutes.
- [ ] Document in `docs/architecture.md` which engine runs where and why: Spark for the one-off backfill and the benchmark, DuckDB for the scheduled increment.
- [ ] Dependabot (or Renovate) for pip, npm and Actions, weekly, grouped.

**Done when:** a PR shows green checks, merging it updates the live site within minutes, and one scheduled refresh has completed with no manual step.

---

## Stage 12: Production

**Why:** "deployed, monitored, can be rolled back, costs nothing" is what turns a study project into something you operated.

Hosting and storage:

- [ ] **Site:** GitHub Pages (simplest; site limit 1 GB) or Cloudflare Pages (preview deployment per PR, one-click rollback, max 25 MiB per file). Pick one, write an ADR. Deploy from the Actions artifact, never from a committed `dist/`.
- [ ] **Site JSON:** deployed together with the site if the total stays well under the hosting limit; otherwise served from object storage with a long `Cache-Control` and content-hashed file names.
- [ ] **Gold Parquet and silver:** not in git. Option A: Cloudflare R2 free tier (10 GB storage, no egress fees), accessed with the S3 API from DuckDB (`httpfs`) and `boto3`. Option B, if gold is small: a GitHub Release asset per refresh. Bronze stays local or is re-downloadable from the sources.
- [ ] Publish gold as a public read-only dataset with a short data dictionary; "you can query it with one DuckDB line" is a strong README section.
- [ ] **Custom domain (optional):** a `.dev` or `.kz` domain with HTTPS via the host. The default `*.github.io` / `*.pages.dev` URL is fine.

Secrets:

- [ ] Secrets only in GitHub Actions secrets (environment `production`): `COMTRADE_API_KEY`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_ENDPOINT`, deploy token. Locally only in `.env`, which is git-ignored.
- [ ] R2 token scoped to one bucket, read/write; a separate read-only token for anything public.
- [ ] Workflows set minimal `permissions:`; forks' PRs get no secrets. `gitleaks` runs in pre-commit and in CI.
- [ ] If a key is ever committed: rotate it first, then clean history.

Monitoring:

- [ ] **Failed-run alert:** `if: failure()` step in `refresh.yml` and `deploy.yml` that opens a GitHub issue with the run link (`gh issue create`) or sends a Telegram bot message.
- [ ] **Data freshness:** the pipeline writes `meta.json` with `last_refresh`, `latest_period`, row counts and quality status. Show it in the site footer and as a README badge (shields.io dynamic JSON badge reading `meta.json`).
- [ ] **Freshness check:** `freshness.yml` runs weekly and fails (and alerts) if `last_refresh` is older than 45 days.
- [ ] **Uptime check:** UptimeRobot free plan (or a scheduled `curl` in Actions) on the site URL and on `meta.json`.
- [ ] **Front-end errors:** a global `error` / `unhandledrejection` handler shows a friendly message; no third-party tracking needed.

Rollback:

- [ ] **Code:** redeploy the previous successful build (Cloudflare Pages: rollback button; GitHub Pages: re-run the last good `deploy.yml` run, or revert the merge commit).
- [ ] **Data:** every refresh writes site JSON and gold under a dated prefix (`snapshots/2026-11/`) and then switches a `current` pointer; rollback = point `current` at the previous snapshot. Keep the last 3 snapshots.
- [ ] Test both rollbacks once on purpose and write down how long each took.

Cost and operations:

- [ ] **Target cost: 0 USD/month** on free tiers. Table in `docs/architecture.md`: service, free limit, your measured usage, headroom.
- [ ] **`docs/runbook.md`**, one short section each:
  - how to rerun one period (`gh workflow run refresh.yml -f period=2025-10`);
  - how to backfill a range locally and upload it;
  - what to do when a refresh fails: source down (rerun later), API quota hit (resume from cache next day), quality gate failed (inspect `quality.json`, fix or add a justified exception, rerun), deploy failed (re-run job);
  - how to roll back code and data;
  - how to rotate a secret;
  - how to add a year, a market or a group.

**Done when:** the site is live on its final URL, a simulated failed refresh raised an alert, a rollback was performed once, and the runbook was followed step by step by someone other than the author.

---

## Stage 13: Showcase

**Why:** work nobody can see or understand in 30 seconds does not count on a CV.

- [ ] **README**, in this order:
  - one-line pitch and the live link;
  - GIF or screenshot of the site (under 5 MB);
  - badges: CI, coverage, last data update, licence;
  - architecture diagram (Mermaid): sources -> bronze -> silver -> gold -> site JSON -> site, with Dagster, quality gates, Actions and storage marked;
  - data volume: rows, GB, years, countries, measured;
  - benchmark table from Stage 5 with the two-sentence conclusion;
  - two or three key findings from Stage 9, each with a number and a link;
  - how to run: the three `make` commands;
  - "query the data yourself" DuckDB one-liner;
  - data sources, licences, limitations.
- [ ] `docs/architecture.md`: layers, schemas, partitioning, incremental logic, which engine runs where, cost table, links to the ADRs.
- [ ] `docs/methodology.md`: CIF vs FOB, mirror data, HS revisions and concordance, source precedence, partial years, known gaps.
- [ ] Repo settings: description, website link, topics (`data-engineering`, `big-data`, `pyspark`, `duckdb`, `polars`, `dagster`, `lakehouse`, `parquet`, `trade-data`, `typescript`), a `LICENSE` (MIT for code), social preview image.
- [ ] Tag `v1.0.0` with release notes when Stage 12 is done.
- [ ] **Write-up** (LinkedIn post + a longer blog article, 800–1200 words): the question, the most interesting finding from Stage 9 with one chart, the architecture in one diagram, the benchmark surprise, what you would do differently. Link the repo and the live site.
- [ ] Prepare a 2-minute spoken walkthrough and answers to: why Parquet and these partitions, why Spark here and DuckDB there, how idempotency is guaranteed, what happens when the source changes schema, what breaks at 100x the data.

**CV bullet template.** Fill the blanks with measured numbers only:

> Built a trade-analytics data platform on UN Comtrade and CEPII BACI data (`___`M rows, `____`–`____`, `___` countries, HS6): medallion lakehouse on partitioned Parquet (`___` GB), PySpark and DuckDB transforms, a Dagster pipeline with incremental idempotent loads and `___` data-quality gates, CI/CD and a monthly scheduled refresh on GitHub Actions at zero hosting cost. Benchmarked Spark vs DuckDB vs Polars (`___` was `___`x faster on `___` rows). Shipped a bilingual TypeScript dashboard (first load `___` KB, Lighthouse `___`) and a `____________` analysis for Central Asia and the EAEU.

Only claim what you built. If Spark was used only for the backfill and the benchmark, say that. If a stage was skipped, remove its words from the bullet. Every number must be reproducible from the repo.

**Done when:** a person who has never seen the project can explain what it does and how it is built after 30 seconds on the README.

---

## Stage 14: Timeline and the minimum strong version

**Why:** a plan with dates gets finished; a list without dates does not.

Suggested pace at 8–10 hours a week:

| Milestone | Weeks | Stages | Result |
|---|---|---|---|
| M1 Foundation | 1–2 | 2, 3 | repo structure, tooling, `make` targets, fixture data, CI lint + test |
| M2 Data platform | 3–5 | 4, 5 | BACI + Comtrade in bronze/silver/gold, benchmark table |
| M3 Pipeline | 6–7 | 6, 10 (pipeline part) | Dagster job, incremental + idempotent, quality gates, pytest coverage |
| M4 Site | 8–10 | 7, 8, 10 (web part) | TypeScript rewrite, bugs fixed, URLs, charts, RU/EN, perf targets |
| M5 Analysis | 11–12 | 9 | two analyses with notebook and site page |
| M6 Production and showcase | 13–14 | 11, 12, 13 | scheduled refresh, monitoring, runbook, README, write-up, `v1.0.0` |

- [ ] Put the milestones in GitHub Milestones and turn each stage's checkboxes into issues.
- [ ] Ship something visible at the end of every milestone (a merged PR set and a short note in the README status section).

**If time is short, the minimum strong version is:**

- [ ] Stage 2 and 3 in full (structure and tooling are cheap and visible).
- [ ] Stage 4 with BACI HS12 only, plus Comtrade for the latest year.
- [ ] Stage 5 with bronze/silver/gold and the benchmark (skip Delta/Iceberg).
- [ ] Stage 6 in full, without dbt.
- [ ] Stage 7 data fixes (except Russian HS names) and code bugs, plus the minimum of Stage 8: TypeScript modules, URL state, JSON + fetch, one trend chart. Skip the treemap, the network graph and the Web Worker.
- [ ] One analysis from Stage 9 (re-export / trade diversion).
- [ ] Stage 10 pytest and quality tests, one Playwright smoke test.
- [ ] Stage 11 `ci.yml`, `deploy.yml` and the monthly `refresh.yml`.
- [ ] Stage 12 hosting, secrets, failed-run alert, freshness badge and the runbook.
- [ ] Stage 13 README with diagram, volume, benchmark and the finding.

Leave for later: RU/EN switch with Russian HS names, extra charts, the second and third analysis, dbt, Delta/Iceberg, custom domain, the blog article.

**Done when:** the six milestones have dates, and it is decided up front whether the target is the full plan or the minimum version.
