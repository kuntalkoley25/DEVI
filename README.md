# DEVI Jewels — Omnichannel Luxury Jewelry Platform

Unified **Web Storefront**, **Admin Portal**, **Shared Backend & Database**, and **Native Android App (Kotlin + Jetpack Compose)** built from the DEVI Jewelry PRD v1.0.

## Architecture

- **`apps/api`** (`http://localhost:4000/api/v1`)
  - Node.js + Express + TypeScript + Prisma ORM (12 core PRD tables + OTP, coupons, bespoke appointments, returns)
  - Zero-config SQLite (`dev.db`) out of the box + `prisma/schema.postgresql.prisma` and `docker-compose.yml` for PostgreSQL 16 + Redis 7
  - Dynamic bullion pricing engine (`(Net Weight × Daily Metal Rate) + Making Charges + Stone Charge + 3% GST`) with Redis/in-memory cache invalidation
  - Concurrency-safe inventory reservation (`FOR UPDATE` on PostgreSQL / serialized atomic conditional decrement on SQLite) + 15-minute price-lock & expiration sweeper
  - AES-256-GCM PAN encryption, 15m JWT + HTTP-only refresh rotation, Razorpay HMAC-SHA256 verification & idempotency, Shiprocket serviceability & AWB booking, and PDFKit GST Tax Invoice (HSN 7113, BIS Hallmark HUID)
- **`apps/web`** (`http://localhost:3000`)
  - Next.js 15 + React + TypeScript + Tailwind CSS
  - Storefront Home (`/`), Faceted Catalog (`/shop`), Rich PDP with Zoom & 360° View + Dynamic Price Breakdown + PIN Check (`/products/[slug]`), 4-Step Shopping Bag & Checkout (`/bag`), My Account Dashboard (`/account`), Orders & Tracking (`/account/orders`), and Admin Portal (`/admin`)
- **`apps/android`** (`in.devijewels.app`)
  - Kotlin + Jetpack Compose + Material 3 + Retrofit + Coil + DataStore
  - Synced in real time with `apps/api` (`http://10.0.2.2:4000` for Android Emulator)

## Quick Start

```bash
# 1. Install dependencies & initialize database
npm install
npm run db:generate
npm run db:push
npm run db:seed

# 2. Run API test suite
npm test

# 3. Start Shared Backend API (port 4000) and Web App (port 3000)
npm run dev:api
npm run dev:web
```

## Accounts

- **Customers:** Sign up or sign in from `/login` using a mobile number or email via OTP.
- **Store Manager (Admin):** Sign in from `/login` with `kk@devi.com` / `kuntal@2226`.
