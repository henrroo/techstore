# TechStore Checkout

Mobile-first single page app to buy tech gadgets with a credit card, backed by a NestJS API that
manages products/stock, customers, deliveries and payment transactions through a card payment
gateway (sandbox).

```
.
├── backend/            # NestJS API — hexagonal architecture + Railway Oriented Programming
├── frontend/           # React + Redux Toolkit SPA (Vite, SCSS modules)
├── infra/              # AWS CDK (TypeScript): product images on S3 + CloudFront
├── scripts/            # Generators (product illustrations)
├── docker/             # PostgreSQL init (creates the e2e test database)
└── docker-compose.yml  # Local PostgreSQL
```

## Checkout flow

1. **Product page** — catalog with price, description and units in stock.
2. **Card & delivery info** — "Pay with credit card" opens a modal with validated card (VISA /
   MasterCard detection) and delivery forms.
3. **Summary** — product amount + base fee + delivery fee in a backdrop, with the pay button.
4. **Final status** — the transaction is created `PENDING` (transaction number), the card is
   charged through the gateway, and once the payment is final the transaction is updated, the
   delivery assigned and the stock decremented.
5. **Back to product page** with the updated stock.

Progress is persisted so a refresh resumes the checkout where the customer left it: the modal
reopens with contact and delivery data, the summary keeps the card token, and a payment that was
being processed is followed up until its final status. Raw card data (number, CVC, expiry) lives
only in the form component and is never written to the store or to `localStorage`.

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
| Backend  | `npm --prefix backend run test:cov`  | 98.7% statements · 99.4% branches · 97.5% functions · 98.6% lines (143 tests) |
| Infra    | `npm --prefix infra test`            | CDK assertions on the synthesized templates (15 tests) |
| Frontend | `npm --prefix frontend run test:cov` | 97.97% statements · 96.86% branches · 97.14% functions · 98.94% lines (72 tests) |

Backend e2e (real PostgreSQL in the `techstore_test` database, payment gateway faked):
`npm --prefix backend run test:e2e` — 9 tests. On a database volume created before `docker/` existed, run
`docker exec techstore-postgres psql -U techstore -c "CREATE DATABASE techstore_test"` once.

Sandbox test cards: `4242 4242 4242 4242` → APPROVED, `4111 1111 1111 1111` → DECLINED (any future
expiry date, any CVC).

## API

Swagger UI: `https://d31ixjkmcds17e.cloudfront.net/docs` (deployed) · `http://localhost:3000/docs` (local).

Live app: https://d31ixjkmcds17e.cloudfront.net

| Method | Path                                | Description                                                        |
| ------ | ----------------------------------- | ------------------------------------------------------------------ |
| GET    | `/api/v1/health`                    | Health check                                                       |
| GET    | `/api/v1/products`                  | List products with stock                                           |
| GET    | `/api/v1/products/:id`              | Product detail                                                     |
| GET    | `/api/v1/checkout/config`           | Fees, legal terms links and the public key for card tokenization   |
| POST   | `/api/v1/transactions`              | Create a `PENDING` transaction (+ customer upsert, delivery data)  |
| POST   | `/api/v1/transactions/:id/payments` | Pay with a card token; `409` if already paid, `502` if gateway down |
| GET    | `/api/v1/transactions/:id`          | Transaction + delivery; syncs with the gateway while `PENDING`     |
| GET    | `/api/v1/customers/:id`             | Customer (email and phone masked)                                  |
| GET    | `/api/v1/deliveries/:id`            | Delivery and its status                                            |
| POST   | `/api/v1/webhooks/payments`         | Gateway `transaction.updated` events (checksum verified)           |

### Payment flow and sensitive data

1. The browser tokenizes the card **directly with the gateway** using the public key from
   `/checkout/config`. Card number and CVC never reach this API (the pay DTO only accepts a `tok_…`).
2. `POST /transactions` validates stock and stores the order as `PENDING` with a unique reference.
3. `POST /transactions/:id/payments` requires terms acceptance, fetches fresh (single-use) acceptance
   tokens, signs `reference + amount + currency` with the integrity secret and charges the card.
4. The final status arrives by polling `GET /transactions/:id` or by webhook. Finalizing is atomic and
   idempotent: one SQL transaction moves `PENDING → final` only once, decrements stock with
   `stock >= quantity` (never negative) and sets the delivery to `ASSIGNED`, `BACKORDER` (stock ran out
   during payment) or `CANCELLED`.

Gateway outages (`5xx`, timeouts) leave the transaction `PENDING` and payable again; gateway rejections
(invalid token, etc.) close it as `ERROR` with the reason.

## Data model

PostgreSQL, money as integer cents (COP), timestamps as `timestamptz`.

```mermaid
erDiagram
  products ||--o{ transactions : "bought in"
  customers ||--o{ transactions : places
  transactions ||--|| deliveries : ships
  products {
    uuid id PK
    varchar sku UK
    varchar name
    text description
    int price_in_cents "CHECK > 0"
    char currency
    int stock "CHECK >= 0"
    varchar image_url
  }
  customers {
    uuid id PK
    varchar email UK
    varchar full_name
    varchar phone_number
  }
  transactions {
    uuid id PK
    varchar reference UK "transaction number"
    uuid product_id FK
    uuid customer_id FK
    int quantity
    int unit_price_in_cents
    int product_amount_in_cents
    int base_fee_in_cents
    int delivery_fee_in_cents
    int total_amount_in_cents "CHECK = sum"
    varchar status "PENDING|APPROVED|DECLINED|VOIDED|ERROR"
    varchar status_message
    varchar gateway_transaction_id UK
    varchar card_brand
    char card_last_four
    timestamptz finalized_at
  }
  deliveries {
    uuid id PK
    uuid transaction_id FK,UK
    uuid customer_id FK
    uuid product_id FK
    int quantity
    varchar recipient_name
    varchar phone_number
    varchar address_line_1
    varchar address_line_2
    varchar city
    varchar region
    varchar postal_code
    char country
    varchar status "PENDING|ASSIGNED|BACKORDER|CANCELLED"
  }
```

Only the card brand and last four digits are stored; no card number, CVC or token is persisted.

## Architecture

**Backend** (`backend/src/modules/<feature>/`)

- `domain/` — entities and **ports** (interfaces), framework-agnostic.
- `application/` — **use cases**, each returning `Result<T, AppError>` (ROP: success/failure tracks).
- `infrastructure/http` — controllers (**driving adapters**) that only call use cases.
- `infrastructure/persistence` — TypeORM repositories (**driven adapters**).
- `infrastructure/payment-gateway` — HTTP client for the card gateway (**driven adapter**), returning
  `Result`s instead of throwing.

Modules: `products`, `customers`, `deliveries`, `transactions` (checkout, payments, webhook).

Security: Helmet security headers, strict CORS, rate limiting, DTO whitelisting (unknown fields
rejected), UUID validation, env validation at boot, secrets only in environment variables, masked PII
in responses, timing-safe webhook signature check, internal errors never leaked to clients.

**Frontend** (`frontend/src/`)

- `app/` — Redux store (Flux: views dispatch actions, thunks run side effects, reducers update
  the single store), typed hooks, and `thunk-extra.ts`: the APIs and timers thunks depend on,
  injected so tests swap them for fakes.
- `features/products/` — catalog slice, API client, product page and card.
- `features/checkout/` — `domain/` (pure card and delivery validation: Luhn, VISA / Mastercard
  detection, expiry, Colombian phone and departments), `api/` (card tokenization straight with the
  gateway using the public key; our API for config, transactions and payments), `checkoutSlice.ts`
  (step machine `PRODUCT → DETAILS → SUMMARY → RESULT`, payment and polling thunks) and the
  components: `CheckoutModal`, `SummaryBackdrop`, `PaymentResult`.
- `shared/` — HTTP client, versioned `localStorage` persistence, accessible `Modal` (bottom sheet
  on phones), Material-style `Backdrop`, form fields, buttons, card brand logos.
- `styles/` — design tokens, mixins (`from(sm|md|lg)` mobile-first breakpoints), global styles.

**Infrastructure** (`infra/`, AWS CDK v2 in TypeScript, one stack per concern, `us-east-1`)

```mermaid
flowchart LR
  user[Browser] -- HTTPS --> cf[CloudFront<br/>web app + API]
  cf -- "/*  (OAC)" --> web[(S3: SPA build)]
  cf -- "/api/*, /docs*  (VPC origin)" --> alb[Internal ALB<br/>private subnets]
  alb --> api[ECS Fargate<br/>NestJS API, ARM64]
  api --> db[(RDS PostgreSQL 17<br/>private subnets)]
  api -- "card payments" --> gw[Payment gateway sandbox]
  api -. "secrets" .-> sm[Secrets Manager<br/>KMS key]
  user -- "product images" --> cfa[CloudFront<br/>static assets]
  cfa -- OAC --> img[(S3: images/products)]
```

- `TechStoreStaticAssets` — product images: private S3 bucket (Block Public Access, SSE-S3,
  TLS-only bucket policy) readable only by its CloudFront distribution through **Origin Access
  Control** (policy scoped with `AWS:SourceArn` + `AWS:SourceAccount`). CloudFront redirects HTTP
  to HTTPS, uses `CachingOptimized` (gzip/brotli), HTTP/2 + HTTP/3, price class 100, and security
  headers (HSTS, `nosniff`, `X-Frame-Options: DENY`, referrer policy, a script-free CSP for SVGs,
  `Cross-Origin-Resource-Policy: cross-origin`). A `BucketDeployment` uploads
  `frontend/public/images/products/*.svg` (generated by `scripts/draw-product-images.py`) as
  `image/svg+xml` with `Cache-Control: public, max-age=604800, s-maxage=31536000`, then
  invalidates `/images/products/*`.
- `TechStoreData` — stateful resources, deployed separately from the app: a VPC with no NAT
  gateways (public subnets for the API tasks, isolated subnets for the database and the load
  balancer), **RDS PostgreSQL 17** (`db.t4g.micro`, encrypted, not public, daily backups, final
  snapshot on delete), and two secrets encrypted with a customer managed KMS key (rotation on):
  `techstore/database` (generated by RDS) and `techstore/payment-gateway` (gateway URL and keys).
- `TechStoreApp` — one CloudFront distribution for the browser, so the SPA and the API share an
  origin (no CORS in production):
  - `/*` → the React build in a private S3 bucket (OAC). Hashed bundles are cached for a year,
    `index.html` is revalidated on every request; a CSP, HSTS and other security headers are
    added at the edge.
  - `/api/*`, `/docs*` → an **internal** Application Load Balancer that CloudFront reaches as a
    **VPC origin**; its security group only admits the CloudFront origin-facing prefix list. No
    caching, all viewer headers forwarded.
  - The API runs on **ECS Fargate** (ARM64, 0.25 vCPU / 0.5 GB) from `backend/Dockerfile`, with a
    deployment circuit breaker (automatic rollback) and ALB health checks on `/api/v1/health`.
    Tasks sit in public subnets with a public IP for outbound calls (payment gateway, ECR, Secrets
    Manager) instead of a NAT gateway; their security group only admits the load balancer, and
    only they can reach the database. Secrets are injected by ECS from Secrets Manager.
  - At boot the API applies pending **TypeORM migrations** (`DB_MIGRATIONS_RUN=true`,
    `synchronize` off), verifies the database TLS certificate against the RDS CA bundle baked into
    the image (`DB_SSL_CA`), resolves image URLs against `ASSETS_BASE_URL`, and trusts two proxy
    hops (`TRUST_PROXY=2`) so rate limiting sees the real client IP.
- The catalog keeps **relative** image paths (`/images/products/<name>.svg`); when
  `ASSETS_BASE_URL` is empty (local development) they stay relative and Vite serves them.

## Deploying the infrastructure

Prerequisites: AWS credentials for the target account (e.g. `AWS_PROFILE`), Node.js 22+, Docker
(builds the API image for `linux/arm64`).

```bash
npm --prefix infra install
cd infra
npx cdk bootstrap                                   # once per account/region
npx cdk deploy TechStoreStaticAssets TechStoreData  # images, VPC, database, secrets
npm run secret:payment                              # copies PAYMENT_* from backend/.env into Secrets Manager
npm run deploy                                      # builds the SPA (VITE_API_URL=/api/v1) and deploys everything
```

The `TechStoreApp` outputs give the app URL, the API and Swagger URLs, and the payment webhook URL
to configure in the gateway dashboard. After changing the payment secret, run `npm run
restart:api` to roll the API tasks. Schema changes ship as migrations: change an entity, then
generate one against a database at the previous schema with
`npm --prefix backend run build && npx --prefix backend typeorm migration:generate -d backend/dist/database/data-source.js backend/src/database/migrations/<Name>`.

For local development, copy the `AssetsBaseUrl` output into `ASSETS_BASE_URL` in `backend/.env`
to load the images from CloudFront. `npm run destroy` removes the stacks (the database leaves a
final snapshot).
