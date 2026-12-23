# Trades Nexus frontend

This is the Next.js frontend for Trades Nexus. It includes the existing public
site, authentication flows, and buyer, seller, agent, and admin dashboards.

## Run locally

1. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_API_URL` to the
   backend API URL.
2. Install dependencies with `npm install`.
3. Start Next.js with `npm run dev`.

The app is available at [http://localhost:3000](http://localhost:3000).
`npm run build` creates the production build, and `npm start` serves it.

Existing client-side routes are served through the Next.js App Router catch-all
so direct links and page refreshes continue to work.
