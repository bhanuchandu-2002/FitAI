# FitAI — Product Requirements Document

## Original Problem Statement
Build interactive frontend + backend for FitAI, an AI-powered Commerce Decision Intelligence Platform for online fashion shopping (from user's uploaded PRD). Solve online shopping "decision confidence" via personalised recommendations, size prediction, and an AI stylist.

## Architecture
- **Backend**: FastAPI + MongoDB (Motor async driver), JWT auth (bcrypt), Claude Sonnet 5 via Emergent LLM key (SSE streaming).
- **Frontend**: React 19 + React Router 7, Tailwind + Shadcn UI, Cormorant Garamond + Outfit + JetBrains Mono fonts, editorial "Cyber-Editorial" theme.

## User Personas
- **Primary**: Priya Sharma, 21, tech-savvy college student in Hyderabad, India — needs confidence in size and style before buying.
- **Admin**: Ops/analytics user.

## Core Requirements (Static)
- Authenticated body/style profile
- AI-powered recommendations with confidence score + explainable reasons
- Brand-aware size prediction
- Wishlist + digital closet
- AI stylist chat (streaming)
- Admin dashboard

## Implemented (Feb 2026)
- JWT email/password auth (register/login/me/profile)
- 12 seeded fashion products across 6 categories
- Products list/search/filter/sort, product detail, alternatives
- Personalized recommendations + trending
- Wishlist + Closet CRUD, size feedback
- Product compare endpoint
- Claude Sonnet 5 SSE-streamed chat + persisted history
- Admin: KPIs (users, products, wishlists, closet, chat), category breakdown, top wishlisted, users table
- Editorial UI: landing (Tetris grid hero), shop, PDP (with dark AI Explainability Bento), feed, closet, profile, admin (dark noise-bg)

### Round 2 (Feb 2026)
- **Digital Twin**: Gemini Nano Banana virtual try-on — style avatar generated from body profile OR selfie upload; composite render endpoint at `/twin/tryon/{id}`
- **Outfit Builder / Look Book**: full CRUD at `/looks`, closet-picker dialog, Claude-written stylist captions
- **Marketplace Ingest**: admin URL paste → BeautifulSoup scrape + Claude enrichment → new product with `marketplace` tag
- **Voice Stylist**: browser MediaRecorder → OpenAI Whisper `/voice/transcribe` → auto-sends → SpeechSynthesis TTS reads response

### Round 3 (Feb 2026)
- **Sustainability Score**: Every product carries `fabric`, `eco_score` (0-100), and `eco_rating` (A-E). Compact eco badge on cards; full sustainability panel on PDP.
- **Occasion Planner** (`/plan`): user picks an event chip or types their own → Claude assembles closet items + shop suggestions with a stylist's note.
- **Share Look**: every look has a `share_id`; public unauthenticated `/l/{share_id}` route shows a shoppable look page with owner name, total value, and CTA.
- **Return Prediction**: PDP shows amber warning banner + size up/down buttons when fit confidence < 60%.

### Round 4 (Feb 2026)
- **Avatar Wizard** (`/avatar`): 4-step wizard with multi-photo upload (face/full_body/side/back), 11 body-type grid, height slider, body-size chips, and advanced face-adjustment sliders. Nano Banana builds the personalised avatar from photos + config.
- **Bag & Pose Try-On** (`/bag`): Add products from PDP to bag → open bag → per-item Try-on with a 6-pose picker (Front, Side, Back, Walking, Editorial, Casual). Nano Banana composites the garment onto the saved avatar in the chosen pose.
- **Style Score Streak** (`/streak`): daily outfit log with per-day scoring (style + sustainability + cohesion breakdown), consecutive-day streak, 30-day heatmap.
- **Group Wishlists** (`/groups`): 6-char shareable codes; members react (5 emojis) and comment on items. Add-to-group dropdown wired into PDP.
- **Weather-Aware Feed**: `/feed` "Use my weather" button → geolocation → Open-Meteo (seasonal-estimate fallback) → climate-scored recommendations reshuffled by temperature/rain/wind.
- **AI Alteration Advisor**: on PDP when fit confidence 55-70%, shows targeted tailor suggestions (Hem, Waist, Sleeves, Straps) instead of a size swap.

## Prioritized Backlog
- **P1**: Debounced live search on /shop, Order/checkout flow, Product image gallery, Persistent chat session across reloads.
- **P2**: Digital Twin / avatar preview, Outfit builder in Closet, Real marketplace product ingest (Amazon/Myntra integration), Voice stylist, Motion Intelligence.
- **P3**: Multi-tenant admin, Predictive analytics, AR try-on.

## Test Credentials
- Demo user: `priya@fitai.com` / `priya1234`
- Admin: `admin@fitai.com` / `admin1234`
