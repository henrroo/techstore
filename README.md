# TechStore Checkout

Mobile-first single page app to buy tech gadgets with a credit card, backed by a NestJS API that
manages products and stock, customers, deliveries and payment transactions through a card payment
gateway (sandbox). Everything runs on AWS, defined as code with the CDK.

- **Live app:** https://d31ixjkmcds17e.cloudfront.net
- **Swagger (OpenAPI):** https://d31ixjkmcds17e.cloudfront.net/docs
- **Sandbox cards:** `4242 4242 4242 4242` is approved, `4111 1111 1111 1111` is declined (any
  future expiry, any CVC).

```
.
├── backend/            # NestJS API: hexagonal architecture (ports & adapters) + Railway Oriented Programming
├── frontend/           # React 19 + Redux Toolkit SPA (Vite, SCSS modules, mobile first)
├── infra/              # AWS CDK v2 (TypeScript): CloudFront, S3, ECS Fargate, RDS, Secrets Manager
├── scripts/            # Catalog photo pipeline (Wikimedia Commons to WebP)
├── docker/             # PostgreSQL init (creates the e2e test database)
└── docker-compose.yml  # Local PostgreSQL
```

## Contents

- [Technology](#technology)
- [Checkout flow](#checkout-flow)
- [Getting started](#getting-started)
- [Tests and coverage](#tests-and-coverage)
- [API](#api)
- [Data model](#data-model)
- [Architecture](#architecture)
- [Security](#security)
- [Cloud deployment](#cloud-deployment)
- [Product photos](#product-photos)

## Technology

| Layer | Stack |
| ----- | ----- |
| Frontend | React 19, TypeScript, Redux Toolkit (Flux), Vite, SCSS modules with CSS grid and flexbox, no UI framework |
| Backend | NestJS 12 (ESM), TypeScript, TypeORM, PostgreSQL 17, class-validator, Swagger, Helmet, throttler |
| Payments | Card gateway sandbox: browser-side card tokenization, server-side charge with an integrity signature, webhooks |
| Tests | Jest everywhere: Testing Library + user-event (frontend), Supertest e2e on a real PostgreSQL (backend), CDK assertions (infra) |
| Cloud | AWS: CloudFront, S3, ECS Fargate (ARM64), Application Load Balancer, RDS PostgreSQL, Secrets Manager, KMS, ECR, CloudWatch Logs |
| IaC | AWS CDK v2 in TypeScript, three stacks |
| Images | Free-license photos converted to responsive WebP (1200 and 640 px) and served from their own CDN |

## Checkout flow

The app follows the 5-step process: **Product page → Card and delivery info → Summary → Final
status → Product page**.

```mermaid
stateDiagram-v2
  direction LR
  [*] --> PRODUCT
  PRODUCT --> DETAILS: Pay with credit card
  DETAILS --> PRODUCT: close
  DETAILS --> SUMMARY: card tokenized
  SUMMARY --> DETAILS: Edit details / card expired
  SUMMARY --> RESULT: Pay
  RESULT --> PRODUCT: Back to the store / 15 s countdown
```

1. **Product page.** Catalog with photos (swipeable gallery), description, highlights, price and
   units in stock. Search, category filters, sorting and an "In stock only" switch.
2. **Card and delivery info.** "Pay with credit card" opens a modal in two stages: the card (live
   card preview, Luhn validation, VISA and Mastercard detection with their logos, expiry, CVC,
   installments) and then contact and delivery address. Quantity is chosen in the side panel.
3. **Summary.** A Material-style backdrop with the product amount, the base fee (always added),
   the delivery fee and the total, the card and the delivery address, the estimated arrival, the
   legal acceptances and the pay button.
4. **Final status.** The API creates the transaction as `PENDING` (transaction number), charges
   the card through the gateway, and when the payment is final updates the transaction, assigns
   the delivery and decrements the stock.
5. **Back to the product page** with the stock updated, by button or automatically after 15 seconds.

Progress survives a refresh: the step, product, quantity, contact and delivery data, the card
token and an in-flight transaction are kept in versioned `localStorage`, and a payment that was
being processed is followed up until it is final. Raw card data (number, CVC, expiry) lives only
in the form component and is never written to the store or to storage.

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser (React + Redux)
  participant G as Payment gateway
  participant A as API (NestJS)
  participant D as PostgreSQL
  B->>A: GET /checkout/config
  A-->>B: fees, terms links, public key
  B->>G: POST /tokens/cards (public key)
  G-->>B: tok_… (card number never reaches the API)
  B->>A: POST /transactions (product, quantity, customer, delivery)
  A->>D: stock check, upsert customer, insert PENDING transaction + delivery
  A-->>B: 201 transaction number
  B->>A: POST /transactions/:id/payments (token, installments, acceptances)
  A->>G: acceptance tokens, signed charge
  A-->>B: 202 PENDING
  loop until final (or webhook)
    B->>A: GET /transactions/:id
    A->>G: GET transaction status
  end
  A->>D: one SQL transaction: final status, stock - quantity, delivery ASSIGNED
  A-->>B: APPROVED / DECLINED / ERROR
```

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

On startup the API syncs the dummy catalog by SKU: new products are inserted with their initial
stock, existing ones get their name, price and photos refreshed, and stock is never overwritten.

## Tests and coverage

| App | Command | Result |
| --- | ------- | ------ |
| Backend | `npm --prefix backend run test:cov` | 144 tests · 98.7% statements, 99.4% branches, 97.5% functions, 98.6% lines |
| Frontend | `npm --prefix frontend run test:cov` | 94 tests · 98.1% statements, 95.3% branches, 97.7% functions, 99.1% lines |
| Infra | `npm --prefix infra test` | 15 tests (CDK template assertions) |

Backend e2e (real PostgreSQL in the `techstore_test` database, payment gateway faked):
`npm --prefix backend run test:e2e`, 9 tests. On a database volume created before `docker/`
existed, run `docker exec techstore-postgres psql -U techstore -c "CREATE DATABASE techstore_test"`
once.

## API

Swagger UI: https://d31ixjkmcds17e.cloudfront.net/docs (deployed), http://localhost:3000/docs (local).

| Method | Path | Description |
| ------ | ---- | ----------- |
| GET | `/api/v1/health` | Health check |
| GET | `/api/v1/products` | Catalog with stock, category, highlights and photo gallery |
| GET | `/api/v1/products/:id` | Product detail (`400` for a malformed id, `404` if missing) |
| GET | `/api/v1/checkout/config` | Fees, legal terms links and the public key for card tokenization |
| POST | `/api/v1/transactions` | Create a `PENDING` transaction (customer upsert, delivery data); `409` without stock |
| POST | `/api/v1/transactions/:id/payments` | Pay with a card token; `409` if already paid, `502` if the gateway is down |
| GET | `/api/v1/transactions/:id` | Transaction and delivery; syncs with the gateway while `PENDING` |
| GET | `/api/v1/customers/:id` | Customer (email and phone masked) |
| GET | `/api/v1/deliveries/:id` | Delivery and its status |
| POST | `/api/v1/webhooks/payments` | Gateway `transaction.updated` events (checksum verified) |

### Payment flow and sensitive data

1. The browser tokenizes the card **directly with the gateway** using the public key from
   `/checkout/config`. Card number and CVC never reach this API (the pay DTO only accepts a `tok_…`).
   The token is bound to the gateway key it was created with, so a key change asks for the card again.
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

PostgreSQL, money as integer cents (COP), timestamps as `timestamptz`. The schema ships as TypeORM
migrations applied at boot.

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
    varchar image_url "cover photo"
    text_array images "gallery, cover first"
    varchar category
    text_array highlights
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

### Backend: hexagonal architecture and ROP

```mermaid
flowchart LR
  subgraph driving[Driving adapters]
    http[HTTP controllers + DTOs]
    hook[Webhook controller]
  end
  subgraph core[Application core]
    uc[Use cases<br/>Result&lt;T, AppError&gt;]
    dom[Domain entities<br/>and ports]
  end
  subgraph driven[Driven adapters]
    repo[TypeORM repositories]
    gw[HTTP payment gateway]
  end
  http --> uc
  hook --> uc
  uc --> dom
  repo -. implements port .-> dom
  gw -. implements port .-> dom
  repo --> pg[(PostgreSQL)]
  gw --> pay[Gateway sandbox]
```

Each feature (`products`, `customers`, `deliveries`, `transactions`) lives in
`backend/src/modules/<feature>/`:

- `domain/`: entities and **ports** (interfaces), framework-agnostic.
- `application/`: **use cases**, each returning `Result<T, AppError>`. Steps are chained on the
  success track (`andThen`, `map`) and a failure short-circuits the rest (Railway Oriented
  Programming); nothing throws for expected errors.
- `infrastructure/http`: controllers (**driving adapters**) that only call a use case and map the
  `Result` to an HTTP response.
- `infrastructure/persistence`: TypeORM repositories (**driven adapters**).
- `infrastructure/payment-gateway`: HTTP client for the card gateway (**driven adapter**), returning
  `Result`s instead of throwing.

### Frontend: Flux with Redux Toolkit

```mermaid
flowchart LR
  view[React views] -- dispatch --> actions[Actions / thunks]
  actions -- side effects --> apis[API clients<br/>tokenization, transactions]
  actions --> reducers[Slices: products, catalog, checkout]
  reducers --> store[(Single store)]
  store -- selectors --> view
  store -- checkout progress --> ls[(localStorage, versioned)]
```

- `app/`: the store, typed hooks, and `thunk-extra.ts` (the APIs and timers the thunks depend on,
  injected so tests swap them for fakes).
- `features/products/`: products slice and API, the `catalog` slice (search, category, sort, in
  stock only) with memoized selectors, and the page: top bar, toolbar, cards with a scroll-snap
  photo gallery.
- `features/checkout/`: `domain/` (pure card and delivery validation: Luhn, VISA and Mastercard
  detection, expiry, Colombian phones and departments), `api/`, `checkoutSlice.ts` (step machine
  and payment and polling thunks) and the components `CheckoutModal`, `CardPreview`,
  `SummaryBackdrop` and `PaymentResult`.
- `shared/`: HTTP client, persistence, accessible `Modal` (bottom sheet on phones), Material-style
  `Backdrop`, form fields, buttons, card brand logos, responsive image helper.
- `styles/`: design tokens as CSS custom properties, mobile-first breakpoint mixins.

**UI and CSS:** mobile first from 320 px (iPhone SE and up), CSS grid and flexbox only, sticky
glass top bar, scroll-snap carousels and chips, a 3D flipping card preview, CSS-only confetti,
skeleton loaders, staggered entrance animations, all disabled under `prefers-reduced-motion`.
Accessible by default: labelled controls, focus management between stages, keyboard-browsable
galleries, `aria-live` status messages. Standard CSS only (with `-webkit-` fallbacks where Safari needs
them), so it works across current Chrome, Safari, Firefox and Edge.

**Images that render fast:** photos are WebP at 1200 and 640 px (median about 30 KB at 1200 px and 12 KB at 640 px) with
`srcset`/`sizes`, explicit width and height (no layout shift), `loading="lazy"` except the first
row, which also gets `fetchpriority="high"`, and are served from a dedicated CloudFront
distribution with long cache lifetimes. Every image sits in a fixed 4:3 box with `object-fit`,
so nothing overflows its card on any screen.

## Security

Aligned with the OWASP Top 10 and ASVS basics:

- **HTTPS everywhere:** CloudFront redirects HTTP to HTTPS, HSTS (one year, subdomains). Behind CloudFront the
  load balancer is only reachable privately through the VPC origin, and the API's connection to the
  database uses TLS verified against the RDS CA bundle.
- **Security headers:** CSP (`default-src 'self'`, no inline scripts or styles, `object-src 'none'`,
  `frame-ancestors 'none'`), `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`,
  `Permissions-Policy` at the edge; Helmet in the API. The deployed site scores **A+ (115/100, 12 of
  12 tests passed)** on [Mozilla Observatory](https://developer.mozilla.org/en-US/observatory/analyze?host=d31ixjkmcds17e.cloudfront.net).
- **Input validation:** DTO whitelisting (unknown fields rejected), UUID checks, quantity caps,
  environment validated at boot.
- **Sensitive data:** card data is tokenized in the browser and never reaches the API; only brand
  and last four digits are stored; customer PII is masked in responses; secrets live in Secrets
  Manager encrypted with a customer managed KMS key, never in the repository or the image.
- **Abuse and integrity:** rate limiting by real client IP, timing-safe webhook checksum, signed
  charges, idempotent and atomic stock updates, internal errors never leaked to clients.
- **Network:** the database and the load balancer are in isolated subnets; the load balancer only
  accepts CloudFront's origin-facing prefix list; containers run as a non-root user.

## Cloud deployment

Everything is deployed on AWS (`us-east-1`) with the CDK, in three stacks.

```mermaid
flowchart LR
  user[Browser] -- HTTPS --> cf[CloudFront<br/>web app + API]
  cf -- "/*  (OAC)" --> web[(S3: SPA build)]
  cf -- "/api/*, /docs*  (VPC origin)" --> alb[Internal ALB<br/>isolated subnets]
  alb --> api[ECS Fargate<br/>NestJS API, ARM64]
  api --> db[(RDS PostgreSQL 17<br/>isolated subnets)]
  api -- "card payments" --> gw[Payment gateway sandbox]
  api -. "secrets" .-> sm[Secrets Manager<br/>KMS key]
  api -. logs .-> cw[CloudWatch Logs]
  user -- "product photos" --> cfa[CloudFront<br/>static assets]
  cfa -- OAC --> img[(S3: images/catalog)]
```

- **`TechStoreStaticAssets`**: the product photos. A private S3 bucket (Block Public Access,
  SSE-S3, TLS-only policy) readable only by its CloudFront distribution through **Origin Access
  Control** (policy scoped with `AWS:SourceArn` and `AWS:SourceAccount`). HTTP/2 and HTTP/3,
  compression, price class 100, security headers. A `BucketDeployment` uploads
  `frontend/public/images/catalog/*.webp` as `image/webp` with
  `Cache-Control: public, max-age=604800, s-maxage=31536000` and invalidates `/images/catalog/*`.
- **`TechStoreData`**: stateful resources, deployed apart from the app. A VPC with no NAT gateways
  (public subnets for the API tasks, isolated subnets for the database and the load balancer),
  **RDS PostgreSQL 17** (`db.t4g.micro`, encrypted, private, daily backups, final snapshot on
  delete), and two secrets encrypted with a KMS key with rotation: `techstore/database` (generated
  by RDS) and `techstore/payment-gateway`.
- **`TechStoreApp`**: one CloudFront distribution for the browser, so the SPA and the API share
  an origin (no CORS in production):
  - `/*` → the React build in a private S3 bucket (OAC). Hashed bundles are cached for a year,
    `index.html` is revalidated on every request.
  - `/api/*`, `/docs*` → an **internal** Application Load Balancer reached as a CloudFront **VPC
    origin**. No caching, viewer headers forwarded.
  - The API runs on **ECS Fargate** (ARM64, 0.25 vCPU / 0.5 GB) from `backend/Dockerfile`, with a
    deployment circuit breaker (automatic rollback) and health checks on `/api/v1/health`. Tasks
    use a public IP for outbound calls instead of a NAT gateway; their security group only admits
    the load balancer, and only they can reach the database. ECS injects the secrets.
  - At boot the API applies pending **TypeORM migrations**, resolves photo paths against
    `ASSETS_BASE_URL`, and trusts two proxy hops so rate limiting sees the real client IP.

Approximate running cost: about 43 USD a month (load balancer 16, RDS 14, Fargate and its public
IPv4 11, KMS and secrets 2).

### Deploying

Prerequisites: AWS credentials for the target account (e.g. `AWS_PROFILE`), Node.js 22+, Docker
(builds the API image for `linux/arm64`).

```bash
npm --prefix infra install
cd infra
npx cdk bootstrap                                   # once per account/region
npx cdk deploy TechStoreStaticAssets TechStoreData  # photos, VPC, database, secrets
npm run secret:payment                              # copies PAYMENT_* from backend/.env into Secrets Manager
npm run deploy                                      # builds the SPA (VITE_API_URL=/api/v1) and deploys everything
```

The `TechStoreApp` outputs give the app URL, the API and Swagger URLs, and the payment webhook URL
to configure in the gateway dashboard. After changing the payment secret, run
`npm run restart:api` to roll the API tasks. Schema changes ship as migrations in
`backend/src/database/migrations/`. For local development, copy the `AssetsBaseUrl` output into
`ASSETS_BASE_URL` in `backend/.env`, or leave it empty to let Vite serve the photos.
`npm run destroy` removes the stacks (the database leaves a final snapshot).

## Product photos

The products are fictional; their photos are free-license files from Wikimedia Commons, listed in
`scripts/catalog-images.json`. `python3 -I scripts/build-catalog-images.py` downloads them, crops
them to 4:3, writes the WebP renditions and refreshes `scripts/catalog-credits.json`.

| Photo | Source file | Author | License |
| ----- | ----------- | ------ | ------- |
| `headphones-1.webp` | [Black brown headphones wired.jpg](https://commons.wikimedia.org/wiki/File:Black_brown_headphones_wired.jpg) | Marcus-richardson | CC BY 4.0 |
| `headphones-2.webp` | [Headphones on wood in black and white (Unsplash).jpg](https://commons.wikimedia.org/wiki/File:Headphones_on_wood_in_black_and_white_%28Unsplash%29.jpg) | Corey Blaz blazphoto | CC0 |
| `headphones-3.webp` | [Headphones 1.jpg](https://commons.wikimedia.org/wiki/File:Headphones_1.jpg) | Not stated (see source) | CC BY-SA 3.0 |
| `smartwatch-1.webp` | [AMOLED Screen Smart Watch.jpg](https://commons.wikimedia.org/wiki/File:AMOLED_Screen_Smart_Watch.jpg) | Project Kei | CC BY-SA 4.0 |
| `smartwatch-2.webp` | [Google Pixel Watch - 1 (cropped).jpg](https://commons.wikimedia.org/wiki/File:Google_Pixel_Watch_-_1_%28cropped%29.jpg) | KKPCW（Kyu3） | CC BY-SA 4.0 |
| `smartwatch-3.webp` | [Smart watch.jpg](https://commons.wikimedia.org/wiki/File:Smart_watch.jpg) | energepic.com | CC0 |
| `keyboard-1.webp` | [2018 Bay Area Mechanical Keyboard Meetup (31007743257).jpg](https://commons.wikimedia.org/wiki/File:2018_Bay_Area_Mechanical_Keyboard_Meetup_%2831007743257%29.jpg) | Patrick Breen | CC BY 2.0 |
| `keyboard-2.webp` | [Mechanical Keyboard.jpg](https://commons.wikimedia.org/wiki/File:Mechanical_Keyboard.jpg) | SolarMainframe | CC BY-SA 4.0 |
| `keyboard-3.webp` | [2018 Bay Area Mechanical Keyboard Meetup (45034409185).jpg](https://commons.wikimedia.org/wiki/File:2018_Bay_Area_Mechanical_Keyboard_Meetup_%2845034409185%29.jpg) | Patrick Breen | CC BY 2.0 |
| `earbuds-1.webp` | [Technics-EAH-AZ60M2 10.jpg](https://commons.wikimedia.org/wiki/File:Technics-EAH-AZ60M2_10.jpg) | RuinDig/Yuki Uchida | CC BY 4.0 |
| `earbuds-2.webp` | [Technics-EAH-AZ60M2 14.jpg](https://commons.wikimedia.org/wiki/File:Technics-EAH-AZ60M2_14.jpg) | RuinDig/Yuki Uchida | CC BY 4.0 |
| `earbuds-3.webp` | [Opera TWS.jpg](https://commons.wikimedia.org/wiki/File:Opera_TWS.jpg) | The Final Checklist | CC0 |
| `speaker-1.webp` | [Creative Sound Blaster Roar 008 (15335379400).jpg](https://commons.wikimedia.org/wiki/File:Creative_Sound_Blaster_Roar_008_%2815335379400%29.jpg) | TAKA&#64;P.P.R.S | CC BY-SA 2.0 |
| `speaker-2.webp` | [Elite Wireless Speaker.jpg](https://commons.wikimedia.org/wiki/File:Elite_Wireless_Speaker.jpg) | NeoBatfreak | CC BY-SA 4.0 |
| `speaker-3.webp` | [Creative Sound Blaster Roar 014 (15335220129).jpg](https://commons.wikimedia.org/wiki/File:Creative_Sound_Blaster_Roar_014_%2815335220129%29.jpg) | TAKA&#64;P.P.R.S | CC BY-SA 2.0 |
| `powerbank-1.webp` | [Charging a smartphone with a USB power bank.jpg](https://commons.wikimedia.org/wiki/File:Charging_a_smartphone_with_a_USB_power_bank.jpg) | Mk2010 | CC BY-SA 4.0 |
| `powerbank-2.webp` | [Itel power bank.jpg](https://commons.wikimedia.org/wiki/File:Itel_power_bank.jpg) | Ojfootwears | CC0 |
| `powerbank-3.webp` | [Power bank for charging phones, torch light, rechargeable fans, e.t.c.jpg](https://commons.wikimedia.org/wiki/File:Power_bank_for_charging_phones,_torch_light,_rechargeable_fans,_e.t.c.jpg) | Specialyvonne | CC BY-SA 4.0 |
| `microphone-1.webp` | [Silver and black studio microphone condenser.jpg](https://commons.wikimedia.org/wiki/File:Silver_and_black_studio_microphone_condenser.jpg) | Jonathan Velasquez | CC0 |
| `microphone-2.webp` | [Neumann U87 Condenser Microphone - Studio A, In Your Ear Studios.jpg](https://commons.wikimedia.org/wiki/File:Neumann_U87_Condenser_Microphone_-_Studio_A,_In_Your_Ear_Studios.jpg) | Will Fisher from Richmond, VA, United States | CC BY-SA 2.0 |
| `microphone-3.webp` | [Microphone in SPNN Podcast studio.jpg](https://commons.wikimedia.org/wiki/File:Microphone_in_SPNN_Podcast_studio.jpg) | Myotus | CC BY 4.0 |
| `mouse-1.webp` | [A black wireless computer mouse.jpg](https://commons.wikimedia.org/wiki/File:A_black_wireless_computer_mouse.jpg) | Pixloom | CC BY-SA 4.0 |
| `mouse-2.webp` | [A wireless computer mouse.jpg](https://commons.wikimedia.org/wiki/File:A_wireless_computer_mouse.jpg) | Pixloom | CC BY-SA 4.0 |
| `mouse-3.webp` | [Wireless mouse block.jpg](https://commons.wikimedia.org/wiki/File:Wireless_mouse_block.jpg) | SanthoshKhan Annadhurai | CC BY-SA 4.0 |
| `monitor-1.webp` | [Desk Setup (Unsplash).jpg](https://commons.wikimedia.org/wiki/File:Desk_Setup_%28Unsplash%29.jpg) | Luke Chesser lukechesser | CC0 |
| `monitor-2.webp` | [Coding workstation (Unsplash).jpg](https://commons.wikimedia.org/wiki/File:Coding_workstation_%28Unsplash%29.jpg) | Farzad Nazifi euwars | CC0 |
| `monitor-3.webp` | [Workspace setup with a computer monitor and desk lamp in an office environment.jpg](https://commons.wikimedia.org/wiki/File:Workspace_setup_with_a_computer_monitor_and_desk_lamp_in_an_office_environment.jpg) | Shixart1985 | CC BY 2.0 |
| `laptop-1.webp` | [Laptop and a mug (Unsplash).jpg](https://commons.wikimedia.org/wiki/File:Laptop_and_a_mug_%28Unsplash%29.jpg) | Ryan Riggins ryan\_riggins | CC0 |
| `laptop-2.webp` | [Laptop on a neat desk (Unsplash).jpg](https://commons.wikimedia.org/wiki/File:Laptop_on_a_neat_desk_%28Unsplash%29.jpg) | Norbert Levajsics levajsics | CC0 |
| `laptop-3.webp` | [Apple-desk-laptop-macbook (24299816666).jpg](https://commons.wikimedia.org/wiki/File:Apple-desk-laptop-macbook_%2824299816666%29.jpg) | www.Pixel.la Free Stock Photos | CC0 |
| `tablet-1.webp` | [Hybrid tablet (Unsplash).jpg](https://commons.wikimedia.org/wiki/File:Hybrid_tablet_%28Unsplash%29.jpg) | Marius Masalar mariusmasalar | CC0 |
| `tablet-2.webp` | [Child draws on tablet while sitting indoors.jpg](https://commons.wikimedia.org/wiki/File:Child_draws_on_tablet_while_sitting_indoors.jpg) | Shixart1985 | CC BY 2.0 |
| `tablet-3.webp` | [Lenovo-X61-Tablet-Mode.jpg](https://commons.wikimedia.org/wiki/File:Lenovo-X61-Tablet-Mode.jpg) | Evan-Amos | Public domain |
| `smartphone-1.webp` | [Businessman holds smartphone while sitting with a laptop closeup.jpg](https://commons.wikimedia.org/wiki/File:Businessman_holds_smartphone_while_sitting_with_a_laptop_closeup.jpg) | Shixart1985 | CC BY 2.0 |
| `smartphone-2.webp` | [Hand-smartphone-technology-calling.jpg](https://commons.wikimedia.org/wiki/File:Hand-smartphone-technology-calling.jpg) | Unknown authorUnknown author | CC0 |
| `smartphone-3.webp` | [Fairphone 02 grey phone in hand on couch Kera 0091 C1 RGB (51535916380).jpg](https://commons.wikimedia.org/wiki/File:Fairphone_02_grey_phone_in_hand_on_couch_Kera_0091_C1_RGB_%2851535916380%29.jpg) | Fairphone | CC BY-SA 2.0 |
| `controller-1.webp` | [Gravis Destroyer PC gamepad (iv) (rear).jpg](https://commons.wikimedia.org/wiki/File:Gravis_Destroyer_PC_gamepad_%28iv%29_%28rear%29.jpg) | Multicherry | CC BY-SA 4.0 |
| `controller-2.webp` | [Gamepad Joel.jpg](https://commons.wikimedia.org/wiki/File:Gamepad_Joel.jpg) | Mzacha | Public domain |
| `controller-3.webp` | [Gravis Destroyer PC gamepad c 2000 (ii).jpg](https://commons.wikimedia.org/wiki/File:Gravis_Destroyer_PC_gamepad_c_2000_%28ii%29.jpg) | Multicherry | CC BY-SA 4.0 |
| `vr-1.webp` | [Colorful VR-AR-XR Headset.jpg](https://commons.wikimedia.org/wiki/File:Colorful_VR-AR-XR_Headset.jpg) | SimonWaldherr (with Midjourney and Photoshop) | CC BY-SA 4.0 |
| `vr-2.webp` | [Plastic VR-Headset For Smartphones.jpg](https://commons.wikimedia.org/wiki/File:Plastic_VR-Headset_For_Smartphones.jpg) | Gurra483 | CC BY 3.0 |
| `vr-3.webp` | [Kid using VR headset - 2017 (36799329265).jpg](https://commons.wikimedia.org/wiki/File:Kid_using_VR_headset_-_2017_%2836799329265%29.jpg) | jencu | CC BY 2.0 |
| `camera-1.webp` | [Mirrorless camera.jpg](https://commons.wikimedia.org/wiki/File:Mirrorless_camera.jpg) | Yitech | CC BY-SA 4.0 |
| `camera-2.webp` | [Adapted Lens on Mirrorless Camera.jpg](https://commons.wikimedia.org/wiki/File:Adapted_Lens_on_Mirrorless_Camera.jpg) | Hallo3800 | CC0 |
| `camera-3.webp` | [Adapted Lens on Mirrorless Camera (side view).jpg](https://commons.wikimedia.org/wiki/File:Adapted_Lens_on_Mirrorless_Camera_%28side_view%29.jpg) | Hallo3800 | CC0 |
| `drone-1.webp` | [Quadcopter camera drone in flight.jpg](https://commons.wikimedia.org/wiki/File:Quadcopter_camera_drone_in_flight.jpg) | Josh Sorenson | CC0 |
| `drone-2.webp` | [Droning (Unsplash).jpg](https://commons.wikimedia.org/wiki/File:Droning_%28Unsplash%29.jpg) | Annie Spratt anniespratt | CC0 |
| `drone-3.webp` | [Aerial shot, Maldives.jpg](https://commons.wikimedia.org/wiki/File:Aerial_shot,_Maldives.jpg) | Dr. Ondřej Havelka (cestovatel) | CC BY-SA 4.0 |

CC BY and CC BY-SA photos were cropped to 4:3 and re-encoded as WebP; the cropped versions keep the same license.
