# Estateo API Integration Notes

Base URL: `VITE_API_URL` (default `http://localhost:5000/api`).

Authentication endpoints: `/auth/register`, `/auth/login`, `/auth/logout`, `/auth/me`.
Properties: `/properties`, `/properties/:id`, `/properties/seller/my-properties`.
Inquiries: `/inquiries`, `/inquiries/my-inquiries`, `/inquiries/seller-inquiries`.

Confirm response shapes against the backend controllers before relying on page-level data mapping.
