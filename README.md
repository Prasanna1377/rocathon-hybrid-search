# RoCathon — Hybrid Creator Search Engine

A hybrid creator search engine built for [ReturnOnCreators] RoCathon challenge.

---

## The Problem

Creator discovery for commerce brands breaks in two common ways:

- **Rigid filters** miss nuance and intent
- **Pure semantic search** returns false positives — creators who match the vibe but not the business fit

A creator may be contextually relevant but commercially weak. Or they may be a top performer who is entirely off-brand. This system combines both signals to produce rankings that reflect real brand decisions.

---

## How It Works

Given a natural language query such as:

> *"creator who reviews smart home gadgets, home upgrades, DIY home improvement tools, office setup gear, and practical household organization products"*

the pipeline:

1. Validates and embeds all 200 creators from the dataset
2. Stores embeddings in PostgreSQL via **pgvector**
3. Embeds the incoming query
4. Retrieves the top 75 semantic matches
5. Reranks results using projected business performance
6. Applies brand-aware boosts and off-brand penalties
7. Writes the full ranked results and top 10 submission JSON to output

---

## Ranking Logic

```
final_score = (semantic_score × 0.45) + (normalized_projected_score × 0.55) + brand_boost + keyword_boost − category_penalty
```

| Component | Description |
|---|---|
| `semantic_score` | Cosine similarity between the query embedding and the creator embedding |
| `normalized_projected_score` | Creator business performance, normalized across the dataset range of 60–100 |
| `brand_boost` | Bonus applied when creator tags align with the target brand profile |
| `keyword_boost` | Bonus applied when creator bio contains direct topic keywords — scales with number of matches |
| `category_penalty` | Penalty applied when the creator has no matching brand category |

### Weight Tuning

The spec recommends starting weights of 0.45 (semantic) and 0.55 (projected). These were validated against the dataset and kept as-is — the 0.55 projected weight correctly ensures that high-vibe / zero-GMV creators rank below good-vibe / high-GMV creators, satisfying the core commerce requirement.

### Ranking Refinements

The initial hybrid ranking still surfaced high-performing but off-brand creators too often. The reranking layer was improved with:

- Stronger boosts for direct brand tag matches
- A **core tag system** — creators matching only peripheral tags (e.g. `Phones & Electronics` only) receive a soft penalty of `0.08`, keeping them in results but below genuinely home-relevant creators
- A **keyword boost** that scales with how many direct topic keywords appear in the creator's bio
- An additional penalty for off-brand creators with semantic scores below `0.63`
- Explainability fields (`matched_brand_tags`, `has_category_match`) for debugging and evaluation

---

## Output Fields

Each ranked result includes:

| Field | Description |
|---|---|
| `semantic_score` | Raw semantic similarity score |
| `normalized_projected_score` | Normalized business performance score |
| `brand_boost` | Boost applied for brand tag alignment |
| `keyword_boost` | Boost applied for bio keyword matches |
| `category_penalty` | Penalty applied for category mismatch |
| `final_score` | Weighted final ranking score |
| `matched_brand_tags` | Tags that matched the brand profile |
| `has_category_match` | Whether the creator matched any preferred category |

---

## Current Search Configuration

**Query:**
> creator who reviews smart home gadgets, home upgrades, DIY home improvement tools, office setup gear, and practical household organization products

**Brand profile:** `brand_smart_home`

**Preferred categories:**
- Home
- Tools & Hardware
- Computer & Office Equipment
- Phones & Electronics

**Preferred audience signals:**
- Gender: Female
- Age ranges: 25–34, 35–44, 45–54

---

## Tech Stack

| Layer | Technology |
|---|---|
| Language | TypeScript / Node.js |
| Database | PostgreSQL + pgvector |
| Embeddings | Ollama · `nomic-embed-text` |
| Infrastructure | Docker |
| Validation | Zod |

---

## Project Structure

```
src/
├── config/
│   ├── env.ts
│   └── brands/
│       └── brandSmartHome.ts
├── db/
│   ├── client.ts
│   └── schema.sql
├── scripts/
│   ├── seed.ts
│   └── search.ts
├── services/
│   ├── embed.ts
│   ├── ingest.ts
│   ├── retrieval.ts
│   ├── rerank.ts
│   └── searchCreators.ts
├── types/
│   ├── brandProfile.ts
│   ├── creator.ts
│   └── rankedCreator.ts
└── index.ts

data/
└── creators.json

output/
├── brand_smart_home_results.json
└── top10_results.json
```

---

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Start PostgreSQL with pgvector

```bash
docker run --name rocathon-postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=rocathon \
  -p 5433:5432 \
  -d pgvector/pgvector:pg16
```

### 3. Create the database schema

```bash
docker exec -i rocathon-postgres psql -U postgres -d rocathon < src/db/schema.sql
```

### 4. Install Ollama and pull the embedding model

```bash
ollama pull nomic-embed-text
```

### 5. Configure environment variables

Create a `.env` file in the project root:

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5433/rocathon
```

### 6. Seed the dataset

```bash
npm run seed
```

### 7. Run the search pipeline

```bash
npm run start
```

Results will be written to:
- `output/brand_smart_home_results.json` — full 75 ranked creators
- `output/top10_results.json` — top 10 in submission format

---

## Additional Scripts

Run a one-off search with a custom query:

```bash
npm run search -- --query="your query here"
npm run search -- --brand=brand_smart_home --top=5
```

---

## Re-running with a New Dataset

1. Replace `data/creators.json` with the new file
2. Re-seed the database: `npm run seed`
3. Run the pipeline: `npm run start`
4. Collect results from `output/`

---

## Known Tradeoffs & Design Decisions

This system is intentionally commerce-first. Some ranking outcomes that might look surprising are actually correct behaviour given the spec's requirements.

**`plumbing_diy_skip` ranks #1** — It holds a `Home` + `Tools & Hardware` tag match and one of the highest projected scores in the dataset. DIY home improvement is adjacent to the smart home brand. This is the spec's "good vibe + high GMV beats perfect vibe + $0 GMV" rule working as designed.

**`apple_insider_cy` ranks in the top 5** — Apple ecosystem content is not directly on-brand, but its projected score of 0.988 is strong enough to survive the peripheral category penalty. A future improvement would be introducing subcategory signals to better distinguish phone/gadget creators from home-tech creators.

**`smart_home_build_eli` ranks #29 out of 75** — This creator has the most topically relevant bio in the entire dataset ("Smart home automation guides using Google Home, Alexa, and HomeKit") and receives the maximum keyword boost. However, a projected score of 63.13 and $0 GMV in the last 30 days gives them a final score of 0.491 — compared to 0.908 for the top result. This is the clearest illustration of why pure semantic search fails in commerce — relevance alone is not enough.

These tradeoffs are not bugs. They are honest outputs of a correctly implemented hybrid commerce ranking system.

---

## Future Improvements

- Subcategory signals to distinguish phone/gadget creators from smart home creators
- Dynamic brand profiles loaded from config files without code changes
- Expose the pipeline as a REST API
- Evaluation scripts for automated ranking quality measurement
- Auto-tune ranking weights per brand type using labelled data

A hybrid creator search engine built for [ReturnOnCreators](https://returnoncreators.com)' RoCathon challenge.

---

## The Problem

Creator discovery for commerce brands breaks in two common ways:

- **Rigid filters** miss nuance and intent
- **Pure semantic search** returns false positives — creators who match the vibe but not the business fit

A creator may be contextually relevant but commercially weak. Or they may be a top performer who is entirely off-brand. This system combines both signals to produce rankings that reflect real brand decisions.

---

## How It Works

Given a natural language query such as:

> *"creator who reviews smart home gadgets, home upgrades, DIY home improvement tools, office setup gear, and practical household organization products"*

the pipeline:

1. Embeds creator bios and style tags
2. Stores embeddings in PostgreSQL via **pgvector**
3. Embeds the incoming query
4. Retrieves the top semantic matches
5. Reranks results using projected business performance
6. Applies brand-aware boosts and off-brand penalties
7. Writes the final ranked results to JSON

---

## Ranking Logic

```
final_score = (semantic_score × 0.45) + (normalized_projected_score × 0.55) + brand_boost − category_penalty
```

| Component | Description |
|---|---|
| `semantic_score` | Cosine similarity between the query embedding and the creator embedding |
| `normalized_projected_score` | Creator business performance, normalized across the dataset range of 60–100 |
| `brand_boost` | Bonus applied when creator tags align with the target brand profile |
| `category_penalty` | Penalty applied when the creator has no matching brand category |

### Weight Tuning

The spec recommends starting weights of 0.45 (semantic) and 0.55 (projected). These were validated against the dataset and kept as-is — the 0.55 projected weight correctly ensures that high-vibe / zero-GMV creators rank below good-vibe / high-GMV creators, satisfying the core commerce requirement.

### Ranking Refinements

The initial hybrid ranking still surfaced high-performing but off-brand creators too often. The reranking layer was improved with:

- Stronger boosts for direct brand tag matches
- A **core tag system** — creators matching only peripheral tags (e.g. `Phones & Electronics` only) receive a soft penalty of `0.08`, keeping them in results but below genuinely home-relevant creators
- An additional penalty for off-brand creators with semantic scores below `0.63`
- Explainability fields (`matched_brand_tags`, `has_category_match`) for debugging and evaluation

---

## Output Fields

Each ranked result includes:

| Field | Description |
|---|---|
| `semantic_score` | Raw semantic similarity score |
| `normalized_projected_score` | Normalized business performance score |
| `brand_boost` | Boost applied for brand tag alignment |
| `category_penalty` | Penalty applied for category mismatch |
| `final_score` | Weighted final ranking score |
| `matched_brand_tags` | Tags that matched the brand profile |
| `has_category_match` | Whether the creator matched any preferred category |

---

## Current Search Configuration

**Query:**
> creator who reviews smart home gadgets, home upgrades, DIY home improvement tools, office setup gear, and practical household organization products

**Brand profile:** `brand_smart_home`

**Preferred categories:**
- Home
- Tools & Hardware
- Computer & Office Equipment
- Phones & Electronics

**Preferred audience signals:**
- Gender: Female
- Age ranges: 25–34, 35–44, 45–54

---

## Tech Stack

| Layer | Technology |
|---|---|
| Language | TypeScript / Node.js |
| Database | PostgreSQL + pgvector |
| Embeddings | Ollama · `nomic-embed-text` |
| Infrastructure | Docker |

---

## Project Structure

```
src/
├── config/
│   ├── env.ts
│   └── brands/
│       └── brandSmartHome.ts
├── db/
│   ├── client.ts
│   └── schema.sql
├── scripts/
│   └── seed.ts
├── services/
│   ├── embed.ts
│   ├── ingest.ts
│   ├── retrieval.ts
│   ├── rerank.ts
│   └── searchCreators.ts
├── types/
│   ├── brandProfile.ts
│   ├── creator.ts
│   └── rankedCreator.ts
└── index.ts

data/
└── creators.json

output/
└── brand_smart_home_results.json
```

---

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Start PostgreSQL with pgvector

```bash
docker run --name rocathon-postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=rocathon \
  -p 5433:5432 \
  -d pgvector/pgvector:pg16
```

### 3. Create the database schema

```bash
docker exec -i rocathon-postgres psql -U postgres -d rocathon < src/db/schema.sql
```

### 4. Install Ollama and pull the embedding model

```bash
ollama pull nomic-embed-text
```

### 5. Configure environment variables

Create a `.env` file in the project root:

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5433/rocathon
```

### 6. Seed the dataset

Place the creator dataset at `data/creators.json`, then run:

```bash
npm run seed
```

### 7. Run the search pipeline

```bash
npm run start
```

Results will be written to `output/brand_smart_home_results.json`.

---

## Re-running with a New Dataset

1. Replace `data/creators.json` with the new file
2. Re-seed the database: `npm run seed`
3. Run the pipeline: `npm run start`
4. Collect results from `output/brand_smart_home_results.json`

---

## Known Tradeoffs & Design Decisions

This system is intentionally commerce-first. Some ranking outcomes that might look surprising are actually correct behaviour given the spec's requirements.

**`plumbing_diy_skip` ranks #1** — It holds a `Home` + `Tools & Hardware` tag match and one of the highest projected scores in the dataset. DIY home improvement is adjacent to the smart home brand. This is the spec's "good vibe + high GMV beats perfect vibe + $0 GMV" rule working as designed.

**`apple_insider_cy` ranks in the top 5** — Apple ecosystem content is not directly on-brand, but its projected score of 0.988 is strong enough to survive the peripheral category penalty. A future improvement would be introducing subcategory signals to better distinguish phone/gadget creators from home-tech creators.

**`smart_home_build_eli` does not rank in the top 10** — This creator has the most topically relevant bio in the entire dataset ("Smart home automation guides using Google Home, Alexa, and HomeKit") and receives the maximum keyword boost. However, a projected score of 63.13 and $0 GMV in the last 30 days means it cannot compete with higher-performing creators. This is the clearest illustration of why pure semantic search fails in commerce — relevance alone is not enough.

These tradeoffs are not bugs. They are honest outputs of a correctly implemented hybrid commerce ranking system.

---

## Future Improvements

- Support multiple brand profiles dynamically
- Expose the pipeline via a REST API
- Add evaluation scripts for ranking comparison and quality measurement
- Auto-tune ranking weights per brand type
- Incorporate additional structured business metrics into reranking

---

## Why This Approach

This solution goes beyond basic vector retrieval to address a real commerce ranking problem. It demonstrates:

- **True vector search** with PostgreSQL and pgvector
- **Local embedding generation** without paid APIs
- **Business-aware reranking** that respects performance signals
- **False positive reduction** through category-aware scoring
- **Explainable outputs** that support debugging and product reasoning