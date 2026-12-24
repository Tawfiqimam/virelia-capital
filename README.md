# Virelia Capital

Fully dynamic international investment platform. Next.js, React, TypeScript.

## Run locally

npm install
npm run dev

Local development stores state in data/state.json. Production uses Postgres when DATABASE_URL or POSTGRES_URL is set, otherwise private Vercel Blob when BLOB_READ_WRITE_TOKEN or BLOB_STORE_ID is set.

## Environment

APP_SECRET signs encryption of the OxaPay merchant key. Set a long random value in production and never commit it.
NEXT_PUBLIC_SITE_URL is the public site address used for OxaPay callback and return links.

## Checks

npm run typecheck
npm test
npm run lint
npm run build
