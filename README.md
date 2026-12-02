# Paparisa Coffee POS

Point of Sale (POS) system for Paparisa Coffee consisting of a **Next.js + Prisma** web application (dashboard, cashier POS, digital menu, inventory, reports, and sync API) and an **Expo React Native** offline-first mobile app (`mobile/`).

## Tech Stack

- **Web & API:** Next.js 15, React 19, TypeScript, Tailwind CSS v4, Prisma ORM (SQLite for local development, PostgreSQL/Supabase schema included)
- **Mobile (`mobile/`):** Expo SDK 52, React Native, `expo-sqlite` offline-first storage, background sync, and ESC/POS Bluetooth thermal receipt printing

## Getting Started (Web)

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables by copying `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

3. Push the Prisma schema and seed initial data:
   ```bash
   npm run setup
   ```

4. Start the development server:
   ```bash
   npm run dev
   ```

## Production / Supabase Setup

A PostgreSQL schema for Supabase is available at `prisma/schema.supabase.prisma`, along with a migration script `npm run db:migrate-supabase` (`prisma/migrate-sqlite-to-pg.ts`). See `.env.example` for the required `DATABASE_URL`, `DIRECT_URL`, and optional Supabase Storage variables.

## Mobile App

See [mobile/README.md](mobile/README.md) for setup, Expo Go testing, and Android APK build instructions.
