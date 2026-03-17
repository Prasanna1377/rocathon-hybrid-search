# RoCathon Hybrid Creator Search Engine

A hybrid creator search engine built for ReturnOnCreators' RoCathon challenge.

This project combines:

1. semantic retrieval using vector embeddings
2. performance aware reranking using `projected_score`

The goal is to return creators who not only match the query contextually, but also perform well from a commerce perspective.

## Problem Statement

Traditional creator search often fails in two ways:

- rigid filters miss context and nuance
- pure semantic search can return creators who match the vibe but have weak business results

This project solves that by using a hybrid ranking pipeline:

1. embed the natural language query
2. retrieve the top semantic matches from PostgreSQL using pgvector
3. rerank those results using `projected_score`
4. optionally boost results using a `BrandProfile`

## Tech Stack

- TypeScript
- Node.js
- PostgreSQL
- pgvector
- Ollama
- `nomic-embed-text` embedding model
- Docker

## Architecture

The search flow is:

Query  
→ embedding generation  
→ vector similarity search in PostgreSQL  
→ top semantic matches  
→ hybrid reranking  
→ final ranked creators

## Ranking Logic

The system uses a hybrid score:

`final_score = (semantic_score * 0.45) + (normalized_projected_score * 0.55) + brand_boost`

### Components

- `semantic_score`: cosine similarity based score from pgvector retrieval
- `normalized_projected_score`: normalized from the dataset range of 60 to 100
- `brand_boost`: small optional boost based on brand preferences such as tags, gender, and age ranges

### Why this works

This helps prevent a common failure case in creator search:

A creator with perfect vibe but weak commerce performance should not outrank a creator with good vibe and strong business performance.

## Project Structure

```text
src/
  config/
    env.ts
  db/
    client.ts
    schema.sql
  scripts/
    seed.ts
  services/
    embed.ts
    ingest.ts
    retrieval.ts
    rerank.ts
    searchCreators.ts
  types/
    creator.ts
    brandProfile.ts
  index.ts

data/
  creators.json

output/
  brand_smart_home_results.json

  Setup Instructions
1. Install dependencies
npm install
2. Start PostgreSQL with pgvector
docker run --name rocathon-postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=rocathon \
  -p 5433:5432 \
  -d pgvector/pgvector:pg16
3. Create the database schema
docker exec -i rocathon-postgres psql -U postgres -d rocathon < src/db/schema.sql
4. Install Ollama

Install Ollama on your machine and pull the embedding model:

ollama pull nomic-embed-text
5. Configure environment variables

Create a .env file in the project root:

DATABASE_URL=postgresql://postgres:postgres@localhost:5433/rocathon
6. Add dataset

Place the provided dataset here:

data/creators.json
Ingest Instructions

To load creators into PostgreSQL:

npm run seed

This will:

read data/creators.json

generate embeddings using Ollama

store creators and embeddings in PostgreSQL

Run Search

To execute the search pipeline:

npm run start

This will:

run a sample query

retrieve semantically similar creators

rerank them using projected score and brand profile preferences

save final results to:

output/brand_smart_home_results.json
Current Brand Profile Example

The current run uses this sample brand profile:

name: brand_smart_home

preferred tags: cleaning, home, family, practical

preferred gender: female

preferred age ranges: 25 to 34, 35 to 44

Example Query
chaotic mom blogger who reviews effective cleaning products
Submission Notes

This solution uses a true vector database workflow with PostgreSQL and pgvector.

It avoids linear scan based semantic matching by:

storing embeddings in a vector column

using pgvector similarity search for retrieval

reranking the retrieved candidates with business aware scoring

Replacing the Dataset Later

When the official creators.json file is provided:

replace data/creators.json

rerun the seed command

npm run seed

rerun the search

npm run start

collect the generated output JSON from the output folder

Future Improvements

tune semantic and projected score weights

add stronger commerce penalties for zero GMV creators

support multiple brand profiles dynamically

expose the search as an API endpoint

add evaluation scripts for ranking comparison


Then save it and run:

```bash
cat README.md