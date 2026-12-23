# CLAUDE.md

This repository holds two independent apps. Do not mix them.

| App | Lives in | Commands |
| --- | --- | --- |
| **AI Global Impact Atlas** | `index.html`, `src/`, `tools/`, `vite.config.mts`, `tsconfig.json`, `tests/atlas.test.mjs` | `npm run dev`, `npm run typecheck`, `npm run build`, `npm run preview`, `npm run test:atlas` |
| **Muse Off** (static app, no build) | `public/`, `scripts/`, `tests/unit.test.mjs`, `tests/e2e.test.mjs` | `npm start`, `npm test` |

`public/` is Muse Off and is what GitHub Pages publishes. Never put Atlas files there. Vite runs with `publicDir: false` for this reason; the Atlas builds to `dist/`.

## AI Global Impact Atlas

A GovTech product: public managers use it to compare policy options, so every figure must be auditable.

### Stack
Vite + React + TypeScript (strict) + Tailwind CSS v4 + Lucide icons + Recharts. The map uses `react-simple-maps`, `d3-geo`, `topojson-client`, `d3-scale` and `world-atlas`. `zod` validates datasets. All data is bundled; the app makes no network requests.

### Design
- Institutional dark mode, situation-room precision. Background `#09090b`, panels `#121215`, borders `#27272a` (tokens in `src/index.css`).
- Clean typography with a terminal / data-intelligence look: sans for prose, monospace for figures and labels. System fonts only.
- Map scale: dark cyan -> amber -> neon red, defined once in `src/lib/colors.ts`, with its bands (Low Risk to Critical Dominance). Always show the legend.
- Text uses neutral inks, not series colors. Every chart value must also be readable without hovering.

### Language
All interface text and data are in English. Place names keep their local spelling.

### Traceability (mandatory)
- Every displayed figure carries **official source, reference year, methodology and confidence level**. In code: a `Sourced<T>` value with a `Provenance`, shown through `AuditSeal` or `StatCard`.
- Describe each source once, in `src/data/sourceRegistry.ts`.
- `method`: `measured` (published data), `modelled` (published model estimate), `estimated` (computed by the Atlas). Estimates are always `low` confidence.
- Never type a figure by hand. Published values come from `tools/update-atlas-data.py`, which writes `src/data/sources.json` and `src/data/brazilStates.json`.
- If a figure the engine needs is missing, estimate it in `src/data/` and mark it. If it is only context, leave it `null` and show "No data".
- Model assumptions live in `COEFFICIENTS` (`src/engine/govSimulation.ts`) and `src/data/scenarios.ts`. Say in the UI that they are assumptions.
- High AI adoption is not the same as AI replacing people. Do not present the takeover date as a forecast.

### Territory and economic classification
- Hierarchy: Global -> Country -> State -> Municipality, each split by sector (`src/types/govAnalytics.ts`).
- Codes: ISO 3166-1 alpha-3, ISO 3166-2, and state code plus local code (IBGE in Brazil).
- Sectors are groups of ISIC Rev. 4 sections; CNAE 2.0 uses the same letters: Technology J, Finance K, Manufacturing C, Healthcare Q, Agriculture and Logistics A + H.
- To add states for a country: fill its `children` in the dataset and add its shapes to `stateShapes` in `src/lib/geography.ts`.
- Municipalities are supported by the types, schema, import and engine, but have no data or map yet.

### Architecture
| Layer | Files |
| --- | --- |
| Types | `src/types/govAnalytics.ts` |
| Published data | `src/data/sources.json`, `brazilStates.json`, `countryStructure.ts` |
| Dataset assembly and estimates | `src/data/aiImpactData.ts`, `estimator.ts` |
| Validation and JSON/CSV import | `src/data/schema.ts` (zod), `importDataset.ts` (no UI yet) |
| Projection engine (pure functions) | `src/engine/govSimulation.ts` |
| Export | `src/lib/technicalNote.ts` |

Components must not reimplement engine math. Policy levers apply to one country and its states; macro parameters apply worldwide.

### Before finishing a change
Run `npm run typecheck`, `npm run build`, `npm run test:atlas` and `npm test`, and look at the page in a browser.
