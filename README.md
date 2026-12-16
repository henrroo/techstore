# TechStore Checkout

Mobile-first single page app to buy tech gadgets with a credit card, backed by a NestJS API that
manages products/stock, customers, deliveries and payment transactions through a card payment
gateway (sandbox).

```
.
├── backend/            # NestJS API — hexagonal architecture + Railway Oriented Programming
├── frontend/           # React + Redux Toolkit SPA (Vite, SCSS modules)
└── docker-compose.yml  # Local PostgreSQL
```

## Checkout flow

1. **Product page** — catalog with price, description and units in stock.
2. **Card & delivery info** — "Pay with credit card" opens a modal with validated card (VISA /
   MasterCard detection) and delivery forms.
3. **Summary** — product amount + base fee + delivery fee in a backdrop, with the pay button.
4. **Final status** — transaction is created `PENDING`, paid through the gateway, then updated;
   on approval the delivery is assigned and stock decremented.
5. **Back to product page** with the updated stock.

Progress is persisted so a refresh resumes the checkout where the customer left it.

## Getting started

Prerequisites: Node.js 22+, Docker.

```bash
docker compose up -d                      # PostgreSQL on :5432
cp backend/.env.example backend/.env      # fill in the payment gateway sandbox keys
cp frontend/.env.example frontend/.env
npm --prefix backend install && npm --prefix frontend install
npm --prefix backend run start:dev        # API on http://localhost:3000/api/v1, Swagger on /docs
npm --prefix frontend run dev             # SPA on http://localhost:5173
```

The database is seeded with dummy products on API startup (idempotent).

## Tests

| App      | Command                          | Coverage |
| -------- | -------------------------------- | -------- |
| Backend  | `npm --prefix backend run test:cov`  | _TBD_    |
| Frontend | `npm --prefix frontend run test:cov` | _TBD_    |

Backend e2e (needs the database): `npm --prefix backend run test:e2e`.

## API

Swagger UI: `http://localhost:3000/docs` (public URL added once deployed).

| Method | Path                    | Description           |
| ------ | ----------------------- | --------------------- |
| GET    | `/api/v1/health`        | Health check          |
| GET    | `/api/v1/products`      | List products + stock |
| GET    | `/api/v1/products/:id`  | Product detail        |

_Transactions, customers and deliveries endpoints: in progress._

## Data model

_In progress — will document `products`, `customers`, `deliveries` and `transactions`._

## Architecture

**Backend** (`backend/src/modules/<feature>/`)

- `domain/` — entities and **ports** (interfaces), framework-agnostic.
- `application/` — **use cases**, each returning `Result<T, AppError>` (ROP: success/failure tracks).
- `infrastructure/http` — controllers (**driving adapters**) that only call use cases.
- `infrastructure/persistence` — TypeORM repositories (**driven adapters**).

Security: Helmet security headers, strict CORS, rate limiting, DTO whitelisting, env validation at
boot, secrets only in environment variables.

**Frontend** (`frontend/src/`)

- `app/` — Redux store (Flux), typed hooks.
- `features/<feature>/` — slice, API client, page and components.
- `shared/` — HTTP client, persistence, utilities. `styles/` — design tokens and mixins.
