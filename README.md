# Potion

Dating app for iPhone + Android. People see who's at the same physical venue right now,
exchange voice intros, and confirm "we met" IRL to unlock chat + venue perks.

> Built as an MVP rejecting the swipe-deck genre: no infinite cards, no paywall theater,
> no fake match dopamine. Just real proximity, real voices, real meetups.

## Stack

| Layer | Tech |
|---|---|
| Mobile | React Native + Expo SDK 54, React Navigation, Zustand |
| Server | Fastify + Prisma + PostgreSQL + Redis + Socket.io |
| Async | BullMQ (push fan-out, photo pipeline, account scrub, digest emails) |
| Shared | TypeScript types + constants in `packages/shared` |
| Infra | Docker Compose for local dev; intended deploy: Fly.io + Neon + Upstash |
| Auth | Phone OTP via Twilio Verify + JWT (access + refresh) |
| Storage | AWS S3 with pre-signed upload URLs |
| Billing | RevenueCat (App Store + Play Store subscriptions) |
| Observability | Sentry (errors) + PostHog (analytics) — both behind feature-flag shims |

## Layout

```
apps/
  mobile/      Expo React Native app
  server/      Fastify API + Socket.io + Prisma
packages/
  shared/      TypeScript types + constants shared by both apps
legal/         Privacy Policy, Terms, Community Guidelines templates
prototype.html Interactive HTML prototype of every screen (no backend needed)
```

## Quick start

```bash
# 1. Install deps
npm install

# 2. Start postgres + redis
docker compose up -d

# 3. Configure server env
cp apps/server/.env.example apps/server/.env
# edit Twilio / AWS / RevenueCat keys (or leave placeholders for dev bypass)

# 4. Migrate + seed
npm run server:migrate
npm run server:seed

# 5. Run server
npm run server          # http://localhost:3000

# 6. Run mobile app (separate terminal)
npm run mobile          # opens Expo dev tools
```

## OTP dev bypass

When Twilio creds are placeholders, the server accepts magic code `123456` for any
phone number. Disabled automatically the moment real Twilio keys are present.

## Prototype

`prototype.html` renders the full app inside a styled iPhone frame — every screen,
every interaction, no native runtime needed. Open in any browser:

```bash
python3 -m http.server 5500
# then http://localhost:5500/prototype.html
```

## License

Proprietary — all rights reserved.
