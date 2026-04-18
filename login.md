# Цифровой Завуч — Workspace

## Overview

"Цифровой Завуч" — a Russian school administration assistant (AIS Hack 3.0 MVP) with a Telegram bot and React admin dashboard. 4 scored modules: (1) Data Extraction with canteen meal_count SUM, (2) Voice-to-Task with Web Speech API + Gemini, (3) Smart Substitution using schedule/staff, (4) Bureaucratic RAG policy assistant on MoE Orders 76/110/130.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite (dashboard artifact)
- **AI**: Gemini via Replit AI Integrations (`@workspace/integrations-gemini-ai`)
- **Telegram**: Bot via webhook (native fetch)

## Artifacts

- `artifacts/api-server` — Express backend (API + Telegram webhook handler)
- `artifacts/dashboard` — React+Vite admin dashboard (preview path: `/`)

## Key Features

### Telegram Bot
- **Teacher registration**: Teachers enter their last name; bot finds them in the school DB of 36 teachers (from XLSX), handles ambiguous matches, and lets them select their active class
- **Class switching**: `/профиль` command lets teachers switch their active class (with inline keyboard buttons)
- **Nutrition delta commands**: "минус 2", "-2", "плюс 1", standalone numbers — subtracts/adds from class total, shows present count
- **AI classification**: Gemini classifies messages as `nutrition` | `incident` | `general` with teacher/class context
- **All messages stored** in PostgreSQL with teacher name and class

### Admin Dashboard
- **Сводка page**: Live stats — total messages, registered teachers, today's messages, nutrition reports, incidents, general questions
- **Журнал сообщений page**: Paginated message log with type filtering
- **Учителя page**: Shows all registered teachers with their class and student count

## Bot Commands

- `/start` — Welcome message; shows current teacher info if registered
- `/профиль` — Switch active class (for teachers with multiple classes)
- `/help` — Help with commands and delta syntax

## API Endpoints

- `POST /api/bot/webhook` — Telegram webhook receiver (handles messages + callback_query)
- `GET /api/bot/messages` — Paginated message log (with `messageType` filter)
- `GET /api/bot/stats` — Aggregate stats including `registeredTeachers`
- `GET /api/bot/teachers` — List of registered teachers with class sizes

## Database Schema

- `bot_messages` — All teacher messages with AI classification, response, teacherName, activeClass
- `registered_teachers` — Teacher registration: telegramUserId → teacherName + activeClass

## School Data

- **36 teachers** from XLSX (нагрузка_учителей_для_хакатона_2025-2026)
- **13 classes**: 7A:15, 7B:9, 7C:14, 8A:20, 8B:20, 8C:22, 8Д:16, 9A:23, 9B:19, 10A:20, 10B:19, 11A:26, 11B:24
- Data in `artifacts/api-server/src/bot/school_data.ts`

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## Environment Variables / Secrets

- `TELEGRAM_BOT_TOKEN` — Telegram bot token from BotFather
- `AI_INTEGRATIONS_GEMINI_BASE_URL` — Auto-set by Replit AI Integrations
- `AI_INTEGRATIONS_GEMINI_API_KEY` — Auto-set by Replit AI Integrations
- `DATABASE_URL` — Replit PostgreSQL connection string

## Webhook

On startup, the API server automatically registers the Telegram webhook at:
`https://<REPLIT_DOMAIN>/api/bot/webhook`
