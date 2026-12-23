# Rentify — Rental & Tenant Tracker

Rentify is a green-themed rental operations workspace built with Vue 3, TypeScript, Vite, Pinia, Axios, Chart.js, NestJS, Prisma, and PostgreSQL.

## Scope

The application includes property and unit records, tenants, leases, monthly invoice generation, partial payments, financial summaries, reports, and in-app notifications. Data is persisted in PostgreSQL. The dashboard reads its figures from the API.

**This implementation is a local development workspace.** Account login, role-based access, user management, and production deployment are not implemented. Do not expose this application to the public or use it for real tenant information. The API has no account boundary. The requested production-ready scope remains incomplete.

## Requirements

- Node.js 22 or later
- PostgreSQL 15 or later
- npm

## Local setup

1. Create a PostgreSQL database named `rentify`.
2. Copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL` to your local database connection.
3. In `backend`, run the commands below.

   ```sh
   npm install
   npm run generate
   npm run migrate
   npm run seed
   npm run dev
   ```

4. In a second terminal, run the following from `frontend`.

   ```sh
   npm install
   npm run dev
   ```

5. Open [http://localhost:5173](http://localhost:5173). The Vite development server forwards API requests to port 3000. API documentation is available at [http://localhost:3000/docs](http://localhost:3000/docs).

The seed creates fictional Philippine rental records if the database has no properties. It uses dates relative to the current month. Run the seed only against a development database.

With the API running against a development database, the rental lifecycle test can be run from `backend` with `npx tsx --test e2e/workflow.test.ts`. It creates and archives test records while retaining their financial history.

## Commands

| Location | Command | Purpose |
| --- | --- | --- |
| backend | `npm run build` | Compile the API |
| backend | `npm test` | Run calculation tests |
| backend | `npm run migrate` | Apply committed migrations |
| backend | `npm run seed` | Insert fictional sample records |
| frontend | `npm run build` | Type-check and build the interface |

## Financial rules

Invoices are unique per lease and billing month. Invoice amounts are copied from the lease when generated. Payments are recorded in a database transaction with a row lock, and amounts exceeding the outstanding balance are rejected. Invoice status is calculated from its payment history and due date. A partially settled invoice becomes overdue after its due date.

Expected rent and outstanding balances are grouped by billing month. Cash collected is grouped by payment date. Collection rate is cash received divided by expected rent and can exceed 100% when older invoices are paid. Monetary values use PostgreSQL decimal columns.

## Data relationships

```mermaid
erDiagram
  PROPERTY ||--o{ UNIT : contains
  UNIT ||--o{ LEASE : has
  TENANT ||--o{ LEASE : signs
  LEASE ||--o{ INVOICE : generates
  INVOICE ||--o{ PAYMENT : receives
  PROPERTY {
    uuid id PK
    string name
    string address
    string city
    string province
  }
  UNIT {
    uuid id PK
    uuid propertyId FK
    string number
    decimal monthlyRent
  }
  TENANT {
    uuid id PK
    string fullName
    string contactNumber
    string status
  }
  LEASE {
    uuid id PK
    uuid tenantId FK
    uuid unitId FK
    decimal monthlyRent
    datetime startDate
    datetime endDate
  }
  INVOICE {
    uuid id PK
    uuid leaseId FK
    datetime billingMonth
    decimal amountDue
    datetime dueDate
  }
  PAYMENT {
    uuid id PK
    uuid invoiceId FK
    decimal amount
    datetime paymentDate
  }
```

## Data dictionary

The complete field definitions and constraints live in `backend/prisma/schema.prisma`.

| Entity | Fields and meaning |
| --- | --- |
| Property | UUID, name, address, city, province, description, archived flag, creation and update timestamps |
| Unit | UUID, property foreign key, number, type, decimal monthly rent, description, amenities, maintenance and archive flags, timestamps |
| Tenant | UUID, full name, contact number, email, home address, emergency contact name and number, status, timestamps |
| Lease | UUID, tenant and unit foreign keys, decimal rent, deposit and advance, start and end dates, status, notes, timestamps |
| Invoice | UUID, lease foreign key, billing month, decimal amount due, due date, timestamps |
| Payment | UUID, invoice foreign key, decimal amount, payment date, method, reference, remarks, creation timestamp |
| Notification | UUID, unique event key, title, message, read flag, creation timestamp |

## Deployment status

The frontend produces static assets in `frontend/dist` and the API compiles to `backend/dist`. A public deployment requires the missing account and access-control features to be implemented and reviewed first. Production hosting and backup procedures have not been verified.
