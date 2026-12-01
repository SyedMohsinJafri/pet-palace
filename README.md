# Pets Palace — MERN E-commerce

This project converts the supplied Pets Palace HTML into a React-mounted storefront and adds an Express/MongoDB API, customer authentication, COD orders, product/category management and an admin area.

## Requirements
- Node.js 20+
- MongoDB 6+ (local or Atlas)
- npm

## Setup
1. Copy `server/.env.example` to `server/.env` and set `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`, and the initial admin credentials.
2. From the project root run `npm install`.
3. Run `npm run seed` to create the initial admin and seed the eight original products plus Starter Bundle.
4. Run `npm run dev`.
5. Frontend: `http://localhost:5173`; API: `http://localhost:4000`.

## Admin
Open `/admin`. The initial admin is created from `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `server/.env`. There is no public admin registration.

## Main routes
- `/` original Pets Palace storefront
- `/login`, `/register`, `/account`
- `/admin`, `/admin/login`, `/admin/products`, `/admin/orders`, `/admin/customers`

## Important notes
- The original source references a local logo file named `WhatsApp Image 2026-11-25 at 8.32.07 PM.jpeg`. That image was not included in the uploaded ZIP. The original inline SVG fallback remains available; add the image to `client/public/` with that exact filename to restore the image asset.
- The storefront's original layout, copy, colors, Tailwind configuration and legacy interactions are retained as the source design. The original static HTML is stored at `client/src/legacy/pets-palace-original.html` for comparison.
- Checkout now submits to the API. The server recalculates prices and stock. COD is the only payment method.
- MongoDB transactions require a replica set (including MongoDB Atlas). The order service uses a transaction and returns a clear error if the deployment does not support transactions.
- Run `npm run build` before deployment. Configure a persistent upload directory or cloud object storage for production product images.
- This workspace cannot verify your own MongoDB credentials or external image/font/CDN availability. Test locally with your configured database before deploying.
