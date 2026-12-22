# Content Platform: backend

REST API for a Medium-style publishing platform with simulated Premium subscriptions.
Stack: Node, Express 5, MongoDB with Mongoose, JWT, bcryptjs.

## Setup
Needs Node 20.19+ and a MongoDB Atlas cluster (or local MongoDB).

    npm ci
    cp .env.example .env      # Windows: copy .env.example .env

In `.env` set `MONGODB_URI`, a random `JWT_SECRET` of 32+ characters, and your own `ADMIN_*` values.
In Atlas, allow your IP address under Network Access.

## Run
    npm run seed:admin        # creates the first admin; safe to run again
    npm run dev               # http://localhost:5000  (npm start without reload)

## Test
    npm test

Needs `MONGODB_URI_TEST`. It creates and drops the database `content_publishing_platform_test`.

## API
Routes are under `/api`: `auth`, `articles`, `admin/articles` (admin only) and `subscription` (readers only).
Request and response formats are in PROJECT_CONTEXT.md.
