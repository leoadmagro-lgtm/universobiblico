# Universo Bíblico — Painel Editorial v0.7

This is an overlay for the existing Universo Bíblico Vite/React application. See `LEIA-ME-PT.txt` for the installation procedure in Brazilian Portuguese.

## Contents
- `src/components/BibleReader.tsx`: existing reader with an entry point to the editorial panel.
- `src/components/ContentStudio.tsx` and `.css`: admin-only editorial studio.
- `supabase/functions/generate-editorial-content/index.ts`: authenticated Edge Function calling OpenAI Responses API with Structured Outputs.
- `supabase/config.toml`: keeps JWT verification enabled for the function.
- Two SQL migrations to create admin authorization and restrict write access.

Never put an OpenAI API key or Supabase secret/service-role key in frontend code or `.env.local`.
