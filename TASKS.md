# Roadmap: from a working site to a Big Data CV project

**Goal:** a recruiter for data-engineering or big-data roles opens the repo and sees, in 30 seconds:
- a real data platform: scale, a lakehouse layout, orchestration, data quality, tests;
- a product on top of it (this site);
- at least one non-trivial analysis.

Review base: commit `b29ce93` ("New design"). Do the stages in order and tick tasks off as you go.

Today the project covers 35 importers, 2 years and only the top rows per view. That is small data, so the first job is to grow the scope.

---

## Stage 1: Foundation

- [ ] **Commit the pipeline.** The page refers to `3_build_site.py` (`index.html:362`), but no scripts are in the repo. Put all code under `pipeline/` with `pyproject.toml` and one entry command.
- [ ] **Stop committing generated data.** `data/` is 47 MB of build output. Add it to `.gitignore`; CI builds it (Stage 3).
- [ ] **Fix EAEU membership.** KZ and KG are tagged only as `ca` in `data/index.js`, so the EAEU shows 3 of 5 members. Allow several groups per market.
- [ ] **Check 2025 completeness.** Store the number of months reported per reporter and year, and warn where a Δ could mislead.
- [ ] **Methodology note:** CIF vs FOB, mirror data, HS version, last update date.

## Stage 2: Scale up the data (makes it "big data")

- [ ] **Add a second, bigger source: CEPII BACI.** It is free and covers bilateral trade for all ~200 countries at HS6 from 1995 onward, harmonised. That's roughly 10M+ rows per year and **200M+ rows** in total. The Comtrade free API is rate-limited, so use it for the latest months and BACI for history.
- [ ] **Widen the scope.** All years (at least 2012 onward), all reporters, and both imports and exports. The site can still focus on EU, CA and EAEU, but the platform holds the world.
- [ ] **Lakehouse layout** with three layers in a medallion architecture:

  | Layer | Contents |
  |---|---|
  | `bronze/` | raw files as downloaded |
  | `silver/` | cleaned, typed, deduplicated, one schema |
  | `gold/` | aggregates the site and the analyses use |

  Store everything as **Parquet**, partitioned by `year` (and `reporter`). Optional: use Delta Lake or Apache Iceberg tables for schema evolution and time travel.
- [ ] **Processing with PySpark.** Write silver → gold transforms in PySpark: joins with the country and HS reference tables, mirror-data reconciliation, aggregations. Keep DuckDB/Polars for local queries.
- [ ] **Benchmark:** run the same gold job in Spark, DuckDB and Polars on 1, 5 and 10+ years. Record time and memory, and put the table in the README. This shows you can choose tools based on measurements, not hype.

## Stage 3: Orchestration, quality and CI

- [ ] **Orchestrate with Airflow or Dagster.** One DAG: download → bronze → silver → gold → export site JSON → deploy. Make it incremental: only new periods are reprocessed, and runs are idempotent.
- [ ] **Data-quality checks** with Great Expectations, pandera or dbt tests. The build fails when:
  - the schema is wrong or keys are duplicated or null;
  - values are negative;
  - reporter totals don't match the sum of partners (±0.5%);
  - a market drops more than 50% year over year without a flag;
  - an HS code is unknown.
- [ ] **dbt for the gold layer (optional but good):** SQL models on DuckDB with docs and lineage. `dbt docs` gives a free data-catalog page for the README.
- [ ] **Docker Compose** that brings up the whole stack locally (Spark, orchestrator, DuckDB) with one command.
- [ ] **CI (GitHub Actions):**
  - `pytest` for the transforms (use a small fixture dataset);
  - Playwright smoke test for the site;
  - a scheduled monthly job that refreshes the latest data and redeploys Pages.

## Stage 4: Analytics and ML (the interesting part for interviews)

Pick 2–3 and write each up as a notebook plus a page on the site:

- [ ] **Trade network analysis.** Model countries as nodes and trade flows as weighted edges (NetworkX or GraphFrames). Find hubs, compute centrality and show how it changed from 2019 to 2025.
- [ ] **Re-export / trade-diversion detection.** Find goods where imports from the EU into CA/EAEU countries jumped while those countries' exports to a third market rose at the same time. This is a well-known real-world question and a strong story.
- [ ] **Mirror-data discrepancy.** Compare reporter imports with partner exports per HS6 pair, and flag pairs with large, persistent gaps (possible misreporting).
- [ ] **Anomaly detection** on monthly flows (Isolation Forest or STL residuals).
- [ ] **Forecasting** imports per market and chapter for the next 12 months (Prophet or LightGBM), with backtesting.

## Stage 5: Product (the existing site as the presentation layer)

- [ ] **Shareable URLs.** Today the hash holds only the view; refresh and Back lose state (`fromHash`, `index.html:357`). Use `#/market/398/2025?p=12`.
- [ ] **Charts:** a treemap for "Что везут", 2024 vs 2025 bars, multi-year trend lines (now that there are many years), and a network graph for Stage 4.
- [ ] **RU/EN switch and Russian HS names.** Search currently works only in English.
- [ ] **Data size:** JSON + `fetch()`, rounded values, `ht.js` (3.9 MB) split by HS chapter. Target first load under 300 KB. Record before and after.
- [ ] **Cleanup:**
  - move the inline JS to TypeScript modules with Vite;
  - merge the two stacked CSS themes (`:root:root:root` override, `index.html:108`);
  - drop the unused PT fonts;
  - debounce search (`index.html:360`);
  - fix the small bugs: `renderRail()` called twice (`:356`), identical branches (`:242`), Enter vs click filter reset (`:261`), `NaN%` when the total is 0 (`:265`).

## Stage 6: Showcase

- [ ] **README:**
  - one-line pitch;
  - GIF or screenshot;
  - live link;
  - **architecture diagram** (sources → bronze/silver/gold → Spark/dbt → gold → site, orchestrated by Airflow/Dagster, CI on Actions);
  - data volume (rows, GB);
  - benchmark table;
  - key findings;
  - how to run.
- [ ] Repo topics (`big-data`, `pyspark`, `data-engineering`, `lakehouse`, `airflow`, `duckdb`, `trade-data`), description, website link, CI badge, "last data update" badge.
- [ ] A short write-up (LinkedIn or blog) about the most interesting finding from Stage 4.

---

## The CV bullet this should support

> Built a trade-analytics data platform on UN Comtrade and CEPII BACI data (200M+ rows, 2012–2025, all countries): medallion lakehouse on Parquet, PySpark transforms, an Airflow DAG with incremental loads and data-quality gates, and CI on GitHub Actions. Benchmarked Spark vs DuckDB vs Polars (X× faster for Y). Published a bilingual dashboard and a trade-diversion analysis for Central Asia and the EAEU.

Fill in the real numbers. Only claim what you actually built.
