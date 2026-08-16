# FitAI — AI Commerce Decision Intelligence Platform

FitAI is an AI-powered fashion shopping assistant built to solve "decision confidence" — helping shoppers trust their size and style choices before buying, through personalized recommendations, brand-aware size prediction, and an AI stylist.

Built for a primary persona (Priya, a tech-savvy college shopper in Hyderabad) plus an admin/ops persona, with an editorial "Cyber-Editorial" visual theme.

## Tech Stack

**Backend**
- FastAPI (single-module `server.py`) + Motor (async MongoDB driver)
- JWT auth with `bcrypt` password hashing
- Claude Sonnet 5 for the AI stylist chat, streamed over SSE, via the Emergent LLM key / `emergentintegrations` + `litellm`
- Gemini ("Nano Banana") for virtual try-on image generation
- OpenAI Whisper for voice-to-text (voice stylist)
- BeautifulSoup for marketplace URL ingestion/scraping

**Frontend**
- React 19 + React Router 7
- Tailwind CSS + shadcn/ui (Radix primitives)
- Framer Motion, Recharts, TanStack Query, react-hook-form + zod
- CRACO build config, fonts: Cormorant Garamond, Outfit, JetBrains Mono

This project was scaffolded and iterated on using the **Emergent** AI app-building platform (see `.emergent/`), which explains the single-file backend and the `memory/`, `test_reports/`, `test_result.md` bookkeeping files.

## Feature Set

Development proceeded in rounds, tracked in [`memory/PRD.md`](memory/PRD.md):

**MVP**
- JWT email/password auth, profile onboarding
- 12 seeded products across 6 categories, search/filter/sort, product detail, alternatives
- Personalized recommendations + trending, wishlist, digital closet, size feedback
- Product compare, Claude-powered stylist chat with persisted history
- Admin dashboard (KPIs, category breakdown, top wishlisted, user table)

**Round 2**
- Digital Twin — Gemini virtual try-on from body profile or selfie
- Outfit Builder / Look Book with Claude-written stylist captions
- Marketplace ingest — admin pastes a URL, scraped + AI-enriched into a new product
- Voice Stylist — record → Whisper transcription → auto-send → text-to-speech reply

**Round 3**
- Sustainability score (fabric, eco score 0–100, eco rating A–E) with a full panel on the product page
- Occasion Planner — Claude assembles closet + shop suggestions for an event
- Shareable public look pages (`/l/{share_id}`)
- Return-prediction warning banner when fit confidence is low

**Round 4**
- Avatar Wizard — 4-step guided avatar creation from multiple photos, body type, measurements
- Bag & pose try-on — add products to a bag, try on in 6 poses
- Style Score Streak — daily outfit scoring, streaks, 30-day heatmap
- Group Wishlists — shareable codes, emoji reactions, comments
- Weather-aware feed via geolocation + Open-Meteo
- AI Alteration Advisor — targeted tailoring suggestions instead of a size swap

## Project Structure

```
backend/
  server.py           # FastAPI app: models, auth, routes, AI integrations (single module)
  requirements.txt
  tests/               # backend_test.py + round2-5 regression suites
frontend/
  src/
    components/        # ChatAssistant, TryOnDialog, RunwayDialog, GreenerDialog, EcoBadge, ...
    components/ui/      # shadcn/ui component library
    pages/               # Landing, Shop, ProductDetail, Closet, Looks, AvatarBuilder, Bag,
                         # Streak, Groups, Plan, Feed, Admin, Profile, CoinsPage, ...
    context/AuthContext.jsx
    lib/api.js
  package.json
memory/PRD.md           # product requirements + round-by-round changelog
test_reports/            # pytest + iteration test result artifacts
design_guidelines.json
```

## Getting Started

### Prerequisites
- Python 3.11+
- MongoDB instance
- Node.js + Yarn
- API keys: an Emergent LLM key (for Claude Sonnet 5 chat) and, depending on which AI features you enable, Gemini and Whisper access

### Backend
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
```
Create `backend/.env` with:
```env
MONGO_URL=mongodb://localhost:27017
DB_NAME=fitai
JWT_SECRET=change-this-secret
EMERGENT_LLM_KEY=your-key-here
CORS_ORIGINS=http://localhost:3000
```
Then run:
```bash
uvicorn server:app --reload --port 8000
```

### Frontend
```bash
cd frontend
yarn install
yarn start   # http://localhost:3000
```

### Test credentials (development seed data)
| Role | Email | Password |
|---|---|---|
| Demo user | `priya@fitai.com` | `priya1234` |
| Admin | `admin@fitai.com` | `admin1234` |

⚠️ These are seeded dev credentials — rotate or remove them before any public/production deployment.

### Running tests
```bash
cd backend
pytest -q
```
Round-by-round regression suites live in `backend/tests/test_round2.py` through `test_round5.py`, with historical results in `test_reports/`.

## Prioritized Backlog

From `memory/PRD.md`:
- **P1** — debounced live search on `/shop`, order/checkout flow, product image gallery, persistent chat session across reloads
- **P2** — outfit builder inside Closet, real marketplace ingest (Amazon/Myntra), Motion Intelligence
- **P3** — multi-tenant admin, predictive analytics, AR try-on

## Notes for Contributors

- `server.py` is currently a single large module — a good early refactor target as the feature set grows (splitting into routers/services, mirroring the structure used in the companion `FitAi-seachengine` project, would make this much easier to maintain).
- Secrets (`JWT_SECRET`, `EMERGENT_LLM_KEY`, DB URLs) should only ever be set via environment variables, never committed.
