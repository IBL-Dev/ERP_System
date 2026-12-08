# ERP frontend

Frontend-only ERP prototype built with Next.js (App Router), React, TypeScript and Tailwind CSS.
There is no backend: every department keeps its data in a React provider seeded from `src/common/const/mock`,
so the reducers and provider methods are the place to swap in API calls later.

## Getting started

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm run lint
```

Read `AGENTS.md` before changing code: this Next.js version differs from older releases.

## Departments

| Department | Route | Status |
|---|---|---|
| Home, sign-in, RBAC | `/`, `/login` | done |
| HR | `/hr/*` | done |
| Inventory | `/inventory/*` | done |
| Sales | `/sales/*` | done |
| Finance | `/finance/*` | done |
| Supplier | `/supplier/*` | done, see below |

## Project structure

```
src/
  app/            routes only; each page renders one feature view
  common/
    type/         shared TypeScript types, one file per department
    const/        constants, labels, routes, menu, and mock seed data (const/mock)
  components/ui/  shared UI (DataTable, Field, Select, Modal, ConfirmDialog, ...)
  features/       one folder per department: Provider, reducer, utils, components/
  lib/            small helpers (dates, ids, formatting, access control)
```

## Supplier department

| Screen | Route | What you can do |
|---|---|---|
| Suppliers | `/supplier/suppliers`, `/supplier/suppliers/[id]` | create, view, edit, delete; set on hold; manage agreed prices |
| Contracts | `/supplier/contracts` | create, view, edit, renew, delete; contract file details |
| Purchase orders | `/supplier/orders`, `/supplier/orders/new`, `/supplier/orders/[id]` | create as draft or issue; edit dates and items while draft; issue; cancel |
| Goods receipt (GRN) | `/supplier/receipts`, `/supplier/receipts/[id]` | create, view, edit while pending, confirm, void; payment notes to Finance |
| Performance | `/supplier/performance` | create, view, edit, delete records; scorecards and delivery history |
| Low stock, requisitions | `/supplier/reorder`, `/supplier/requisitions` | unchanged: approval workflow that feeds purchase orders |

### Rules worth knowing

- **Generated values are read-only:** supplier ID (`S-001`), contract ID (`SC-001`), PO number (`PO-4501`),
  order item ID (`OI-7001`), receipt ID (`RC-1001`), GRN number (`GRN-6001`), performance ID (`SP-001`), created-at dates.
- **Delete is protected.** A supplier with contracts, orders, receipts, performance records or requisitions cannot be deleted
  (set it to "On hold"). A contract that purchase orders were placed under cannot be deleted.
- **Purchase orders are never deleted.** Workflow: `draft -> issued -> received -> closed`, plus `cancelled`.
  Items and dates change only while draft. Issuing prices every item from the supplier's contract and tells Inventory to expect the goods.
  Cancelling is allowed for drafts and for issued orders whose goods have not arrived; Inventory then drops the expected goods.
  `received` means the GRN was confirmed; `closed` means Finance paid the supplier.
- **Goods receipts are never deleted.** `pending -> confirmed`, or `voided`. Only orders whose goods have arrived in Inventory can
  receive a GRN, one active GRN per order. Confirming records the delivery and sends a payment note to Finance.
  A confirmed GRN cannot be edited or voided here.
- **Performance records are calculated, not typed.** Quality acceptance rate = accepted units / ordered units.
  Overall score = average of on-time delivery, quality acceptance and pricing compliance, over the deliveries
  confirmed in the period. A period with no deliveries cannot be scored, and periods of one supplier cannot overlap.
- **Contract files:** only the file name, size and type are stored (PDF or Word, up to 5 MB). Nothing is uploaded.
- **Warehouses:** there is no warehouse master data, so `WAREHOUSES` in `src/common/const/supplier.const.ts` is a fixed list.

### Assumptions (please confirm against the ERD)

The ERD file was not supplied; relationships were taken from the requirements and the existing code.
Supplier 1-n Contract; Supplier 1-n Purchase order (the order is priced from the supplier's current contract);
Purchase order 1-n Order item; Purchase order 1-n GRN (one active at a time); Supplier 1-n Performance record.
Product ID is the Inventory SKU. "Received by" is an HR employee. Payment terms now live on the contract
(days); the supplier's delivery time stays on the supplier.
