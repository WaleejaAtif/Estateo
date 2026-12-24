# Estateo Frontend

React + Vite starter for the Estateo real-estate marketplace.

## Setup

1. Open this folder in VS Code.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Keep `VITE_API_URL=http://localhost:5000/api` for local backend development.
5. Run `npm run dev`.

## Notes

- This ZIP provides the frontend structure and starter UI.
- API service files are prepared for the Estateo backend, but individual pages and workflows still need implementation and testing.
- Authentication uses cookie credentials (`withCredentials: true`). Ensure backend CORS allows the frontend origin and credentials.
