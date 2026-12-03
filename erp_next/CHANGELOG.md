# Changelog

## Supplier department update

### Added
- **Suppliers:** edit and delete; first name, last name, designation, company name, rating; system-generated ID and created-at
  (read-only); validation for required fields, email, phone, duplicate company and email; delete protection when records depend on the supplier.
- **Contracts:** create, view (dialog), edit, delete; contract number, supplier picker showing ID and name, payment terms (days),
  contract file details; validation for dates, duplicate numbers and overlapping periods for one supplier; delete blocked once orders exist under it.
- **Purchase orders:** detail page; draft status; editable order and expected delivery dates; add, change and remove items while draft;
  issue a draft; cancel (draft, or issued before goods arrive); order item IDs; status workflow `draft -> issued -> received -> closed`, `cancelled`.
- **Goods receipts (GRN):** new entity with receipt ID, GRN number, order, supplier (from the order), warehouse, received date,
  received by (employee), status; create, view, edit while pending, confirm, void with a reason; detail page.
- **Performance records:** stored per supplier and period with quality acceptance rate and overall score (calculated);
  create, view, edit, delete; filters by supplier and period.
- **Shared UI:** `Modal`, `ConfirmDialog` (native `<dialog>`), `ReadOnlyInput`, `Button variant="danger"`.
- Sorting and pagination on the Supplier tables.
- Inventory: `cancelExpected` so a cancelled purchase order removes its in-transit inbound documents.

### Changed
- Supplier `name` is the company name; `contact` became first and last name; `supplierSince` became `createdAt`.
- Payment terms moved from the supplier to the contract. Finance due dates now use the contract's terms (30 days if none).
- The old "Confirm receipt" card was replaced by the GRN flow: create a GRN, then confirm it. Delivery record and payment note
  creation is unchanged and now happens on confirmation, using the GRN's received date.
- Closed orders now mean "supplier paid"; confirmed-but-unpaid orders are `received`. Finance marking a note paid closes the order.
- Adding a supplier no longer creates an empty placeholder contract; create it under Contracts.
- PO lines gained an `id` (order item ID). `createOrder` now returns a result with a reason instead of `null`.

### Removed
- `src/features/supplier/components/reducer.ts`, an out-of-date duplicate of `features/supplier/reducer.ts`.

### Known limitations
- Frontend only: no persistence, no real file upload.
- Warehouse list is fixed (no warehouse master data).
- The ERD was not provided; relationships are listed in README.md under "Assumptions".
