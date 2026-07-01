<p align="center">
  <img src="./src/public/image.png" alt="Order Management API logo" width="66" height="66"/>
</p>

<h1 align="center">Order Management API</h1>

<p align="center">
  Production-style NestJS backend for authentication, product management, and transactional order processing.
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> |
  <a href="#architecture">Architecture</a> |
  <a href="#database-schema">Schema</a> |
  <a href="#order-id-algorithm">Order IDs</a> |
  <a href="#deployment-readiness">Deployment</a>
</p>

A production-style NestJS REST API for a simple order management system. The project uses MySQL, Prisma, JWT authentication, DTO validation, Swagger documentation, global exception handling, rate limiting, idempotent order creation, and transactional stock reservation.

## Requirements Map

| Assignment requirement | Implementation |
| --- | --- |
| User registration/login | `POST /api/auth/register`, `POST /api/auth/login` |
| JWT authentication | Passport JWT strategy and `JwtAuthGuard` |
| Product CRUD | `POST/GET/PATCH/DELETE /api/products` |
| Order APIs | `POST/GET/PATCH /api/orders` |
| Unique readable order ID | `OrderIdService` plus `OrderSequence` table |
| MySQL database | Prisma datasource with Docker Compose MySQL |
| DTO validation | Global `ValidationPipe` with whitelist and transform |
| Global exception filter | Consistent JSON error envelope |
| Proper module structure | Auth, Users, Products, Orders, OrderId, Prisma, Common |
| Bonus | Pagination, filtering, sorting, Swagger, rate limiting, idempotency |

## Quick Start

One-command local setup for Windows, macOS, and Linux:

```bash
npm install
npm run local:setup
npm run start:dev
```

Or start setup and the dev server together:

```bash
npm run local:dev
```

Manual equivalent:

```bash
npm install
cp .env.example .env
docker compose up -d
npx prisma migrate deploy
npm run prisma:seed
npm run start:dev
```

Open Swagger:

```text
http://localhost:3000/api/docs
```

Useful local commands:

| Command | Purpose |
| --- | --- |
| `npm run local:setup` | Creates `.env`, starts MySQL, generates Prisma Client, applies migrations, and seeds data |
| `npm run local:dev` | Runs local setup, then starts the NestJS dev server |
| `npm run db:up` | Starts the MySQL Docker container |
| `npm run db:down` | Stops the MySQL Docker container |
| `npm run db:logs` | Streams MySQL container logs |
| `npm run deploy:check` | Runs lint, unit tests, e2e tests, build, and Prisma schema validation |

## Architecture

```mermaid
flowchart LR
  Client[API Client] --> Main[NestJS App]
  Main --> Auth[Auth Module]
  Main --> Products[Products Module]
  Main --> Orders[Orders Module]
  Orders --> OrderId[Order ID Module]
  Auth --> Users[Users Module]
  Users --> Prisma[Prisma Module]
  Products --> Prisma
  Orders --> Prisma
  OrderId --> Prisma
  Prisma --> MySQL[(MySQL)]
```

The code is organized by business capability. Controllers own HTTP shape, DTOs own validation, services own business rules, and Prisma owns persistence. Shared concerns such as pagination, current-user extraction, and exception formatting live under `src/common`.

## Authenticated Request Flow

```mermaid
sequenceDiagram
  participant C as Client
  participant A as Nest API
  participant G as JwtAuthGuard
  participant S as Service
  participant D as MySQL

  C->>A: Request with Authorization: Bearer token
  A->>G: Validate JWT
  G->>D: Load user by token subject
  D-->>G: User exists
  G-->>A: Attach request.user
  A->>S: Call business service
  S->>D: Query or mutate data
  D-->>S: Result
  S-->>A: Response object
  A-->>C: JSON response
```

## Database Schema

```mermaid
erDiagram
  User ||--o{ Order : places
  Order ||--|{ OrderItem : contains
  Product ||--o{ OrderItem : referenced_by
  OrderSequence ||--o{ Order : generates

  User {
    string id PK
    string email UK
    string name
    string passwordHash
    datetime createdAt
    datetime updatedAt
  }

  Product {
    string id PK
    string name
    string category
    decimal price
    int stockQuantity
    datetime deletedAt
    datetime createdAt
    datetime updatedAt
  }

  Order {
    string id PK
    string orderId UK
    string userId FK
    enum status
    decimal totalAmount
    string idempotencyKey UK
    datetime createdAt
    datetime updatedAt
  }

  OrderItem {
    string id PK
    string orderId FK
    string productId FK
    int quantity
    decimal unitPrice
    decimal lineTotal
  }

  OrderSequence {
    string id PK
    string scope UK
    int value
    datetime createdAt
    datetime updatedAt
  }
```

## Order Creation Flow

```mermaid
sequenceDiagram
  participant C as Client
  participant O as OrdersService
  participant P as Products
  participant I as OrderIdService
  participant D as MySQL

  C->>O: POST /api/orders with items and optional Idempotency-Key
  O->>D: Check existing order by idempotency key
  O->>D: Begin transaction
  O->>P: Load each product
  O->>D: updateMany stock where stockQuantity >= requested quantity
  D-->>O: Reservation succeeds or fails
  O->>I: Generate readable order ID
  I->>D: Upsert and increment OrderSequence
  I-->>O: ELE-WIR-260701-0001-A7F2
  O->>D: Create Order and OrderItems
  D-->>O: Commit
  O-->>C: Created order
```

## Order ID Algorithm

Format:

```text
{CATEGORY3}-{PRODUCT3}-{YYMMDD}-{SEQ4}-{USER4}
```

Example:

```text
ELE-WIR-260701-0001-A7F2
```

How it works:

- `CATEGORY3`: first 3 uppercase alphanumeric characters from the primary product category.
- `PRODUCT3`: first 3 uppercase alphanumeric characters from the primary product name.
- `YYMMDD`: UTC creation date.
- `SEQ4`: per-scope sequence from `OrderSequence`, incremented inside the same transaction as order creation.
- `USER4`: first 4 hex characters of a SHA-256 hash of the user ID.

Why it is unique:

- The sequence scope is `{CATEGORY3}-{PRODUCT3}-{YYMMDD}`.
- Prisma increments that sequence inside the order creation transaction.
- The database has a unique constraint on `Order.orderId`.
- If a rare collision or retry conflict appears, the unique constraint protects the system.

## API Summary

All product and order routes require `Authorization: Bearer <token>`.

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Register and return JWT |
| `POST` | `/api/auth/login` | Login and return JWT |
| `POST` | `/api/products` | Create product |
| `GET` | `/api/products` | List with `page`, `limit`, `category`, `search`, `sortBy`, `sortOrder` |
| `GET` | `/api/products/:id` | Get product |
| `PATCH` | `/api/products/:id` | Update product |
| `DELETE` | `/api/products/:id` | Soft delete product |
| `POST` | `/api/orders` | Create order |
| `GET` | `/api/orders` | List with `page`, `limit`, `status`, `sortBy`, `sortOrder` |
| `GET` | `/api/orders/:id` | Get order |
| `PATCH` | `/api/orders/:id/status` | Update status |
| `PATCH` | `/api/orders/:id/cancel` | Cancel before shipping |

## Idempotency

`POST /api/orders` accepts an optional `Idempotency-Key` header. When the same authenticated user retries the same key, the API returns the original order instead of creating another one. The key is stored with a unique constraint, which protects against duplicate orders during network retries or double-clicks.

## Rate Limiting

The app uses `@nestjs/throttler`.

- General API limit defaults to `100` requests per `60` seconds.
- Auth endpoints default to `5` requests per `60` seconds.
- Values are controlled through `.env`.

## Status Rules

Valid order statuses:

```text
PENDING, CONFIRMED, PROCESSING, SHIPPED, DELIVERED, CANCELLED
```

Rules:

- New orders start as `PENDING`.
- Cancelled orders cannot be updated.
- Delivered orders cannot be updated.
- Orders cannot be cancelled after `SHIPPED` or `DELIVERED`.
- Cancelling an order restores reserved stock.

## Testing

```bash
npm run lint
npm run test
npm run test:e2e
npm run build
```

The e2e tests are intentionally mocked at the service layer so route validation and request wiring can run without a database. Prisma-backed behavior is covered in service tests and can be manually verified through Swagger against the Docker MySQL database.

## Deployment Readiness

This repository does not include a cloud-specific deployment target because the assignment is backend-focused, but it does include a deploy-readiness check:

```bash
npm run deploy:check
```

That command is designed to be safe on Windows, macOS, and Linux. It verifies code quality, tests, build output, and Prisma schema validity before a release. A typical production deployment would then run:

```bash
npm ci
npm run build
npx prisma migrate deploy
npm run start:prod
```

The important production difference is database ownership: local development uses Docker MySQL, while production should use a managed MySQL service or a separately operated MySQL instance.

## How Local Infrastructure Works

This project runs the application locally with Node.js and runs MySQL through Docker Compose.

```mermaid
flowchart LR
  Dev[Developer Machine] --> Nest[NestJS API on localhost:3000]
  Nest --> Prisma[Prisma Client]
  Prisma --> MySQL[(MySQL container on localhost:3306)]
  Compose[docker-compose.yml] --> MySQL
  Env[.env DATABASE_URL] --> Prisma
```

- `docker-compose.yml` starts a MySQL 8.4 container and exposes it on `localhost:3306`.
- `.env` provides `DATABASE_URL`, which tells Prisma how to connect to that MySQL container.
- `npx prisma migrate deploy` applies the SQL migration from `prisma/migrations` into MySQL.
- `npm run prisma:seed` inserts sample products so the API can be tested quickly.
- The NestJS app itself runs with `npm run start:dev`; it does not run inside Docker in this version.

## FAQ: Backend Design Decisions

**Q1. What happens if two users order the last item at the same time?**

The order flow reserves stock inside a database transaction using a conditional update: stock is decremented only when `stockQuantity >= requestedQuantity`. If another request already took the last unit, the second request fails with an insufficient stock response instead of overselling.

**Q2. What happens if the client retries the order request because of a timeout?**

The API supports an `Idempotency-Key` header for order creation. If the client retries with the same key, the backend returns the original order instead of creating a duplicate. This protects against double-clicks, mobile network retries, and gateway timeouts.

**Q3. Why are products soft deleted instead of hard deleted?**

Orders need historical product data to remain understandable. If a product is hard deleted, old order records may point to missing product references. Soft delete keeps old orders valid while hiding the product from active product listings.

**Q4. Why is the order ID generated in the backend instead of the frontend?**

The backend is the source of truth. If the frontend generated order IDs, duplicate IDs or spoofed IDs could be submitted. The backend generates IDs inside the same transaction that creates the order, then the database enforces uniqueness.

**Q5. Why does the API use DTO validation instead of trusting request bodies?**

Backend APIs should never trust client input. DTO validation blocks malformed prices, negative stock, empty product names, invalid statuses, and unexpected fields before they reach business logic. This reduces bugs and keeps service code cleaner.

## Production Considerations

If I continued this beyond the take-home scope, I would focus on the areas that make the system easier to operate safely under real traffic:

- **Managed database operations**: run MySQL as a managed database in production, with automated backups, point-in-time recovery, and migration approval before release. Locally, MySQL is Docker-based for convenience; production should prioritize durability and recovery.
- **Request IDs and structured logging**: attach a request ID to every incoming request and log important events as structured JSON. This makes it much easier to trace one failed order across API logs, database activity, and monitoring tools.
- **Authorization model**: add roles or permissions if product management should be admin-only while customers can only create and read their own orders. The current implementation keeps the assignment simple with JWT authentication only.
- **Operational observability**: track metrics for order creation failures, stock conflicts, duplicate idempotency attempts, authentication failures, and rate-limit events. These are the signals I would want first in dashboards and alerts.
- **Concurrency hardening**: the current order flow uses transactional stock reservation and database uniqueness constraints. At higher scale, I would add integration tests against real MySQL concurrency and tune transaction isolation/indexing based on observed contention.

---

<p align="center">
  <img src="./src/public/main.png" alt="Order Management API logo" width="100" height="100" />
</p>

<p align="center">
  Built as a senior-friendly take-home backend: readable structure, explicit tradeoffs, and production-minded defaults.
</p>
