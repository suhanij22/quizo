# Quizo

A real-time quiz platform. A host creates a quiz and shares a 6-digit code, players join from the web or a mobile app, and everyone answers live while the leaderboard updates after each question.

## Features

- Sign up and log in
- Create quizzes with timed questions
- Host a live session with a 6-digit join code
- Join as a guest with just a username
- Server-side timing and scoring: faster correct answers earn more points (500 to 1000)
- Live leaderboard after every question
- Web app and React Native player app

## Tech stack

| Part | Technology |
|---|---|
| Web app | Next.js, React, Tailwind CSS |
| Mobile app | React Native, Expo |
| REST API | Node.js, Express, JWT, bcrypt |
| Real-time server | WebSockets (`ws`), Zod validation |
| Database | PostgreSQL, Prisma |
| Monorepo | Turborepo, pnpm workspaces |

## How it works

```
 Web app ----- HTTP -----> http-backend ---+
    |                                      |
    +------- WebSocket --> ws-backend -----+--> PostgreSQL
                              ^
 Mobile app --- WebSocket ----+
```

- `http-backend` handles accounts, quizzes and session creation.
- `ws-backend` runs live games. It keeps each active room in memory, controls the timer and saves results to the database.

## Project structure

```
apps/
  frontend/       Next.js web app (host and player)
  http-backend/   REST API
  ws-backend/     WebSocket game server
packages/
  db/             Prisma schema, migrations and client
  common/         Shared WebSocket message schemas
  backend-common/ Shared backend config
quizo-mobile/     React Native player app
```

## Getting started

### Prerequisites

- Node.js 24 or later
- pnpm
- Docker (or any PostgreSQL database)

### 1. Install

```bash
git clone https://github.com/suhanij22/quizo.git
cd quizo
pnpm install
```

### 2. Set up the database

```bash
docker compose up -d
```

Create `packages/db/.env`, using the password from `docker-compose.yaml`:

```env
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/mydb"
```

Then generate the Prisma client and apply the migrations:

```bash
cd packages/db
pnpm exec prisma generate --config prisma7.config.ts
pnpm exec prisma migrate deploy --config prisma7.config.ts
cd ../..
```

### 3. Build the backends

```bash
pnpm turbo run build --filter=http-backend --filter=ws-backend
```

### 4. Run

Use a separate terminal for each command, from the project root:

```bash
pnpm --filter http-backend start   # http://localhost:3001
pnpm --filter ws-backend start     # ws://localhost:8080
pnpm --filter frontend dev         # http://localhost:3000
```

### 5. Run the mobile app

1. Set `SERVER_IP` in `quizo-mobile/App.tsx` to your computer's local IP address.
2. Connect your phone to the same network as your computer.
3. Start the app and scan the QR code with Expo Go:

```bash
cd quizo-mobile
npm install
npx expo start
```

## Playing a game

1. Sign up on the web app and create a quiz with questions.
2. Start a session to get a join code.
3. Players enter the code and a username.
4. The host presses **Start**.

## Roadmap

- Move secrets and server URLs to environment variables
- Restrict quiz answers to the quiz owner
- Let players reconnect to a running game
- Deploy the web app and backends

## Author

**Suhani Jain**, [@suhanij22](https://github.com/suhanij22)