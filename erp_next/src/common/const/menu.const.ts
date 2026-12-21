import type { MenuNode } from "../type";
import { ROUTES } from "./routes.const";

export const INVENTORY_MENU: MenuNode = {
  id: "inventory",
  label: "Inventory department",
  description: "Stock levels, item lifecycle, stock movement and reordering.",
  children: [
    { id: "inv-overview", label: "Inventory overview", code: "INV00", href: ROUTES.inventory.overview },
    { id: "inv-stock", label: "Stock levels", code: "INV01", href: ROUTES.inventory.stock },
    { id: "inv-lifecycle", label: "Item lifecycle", code: "INV02", href: ROUTES.inventory.lifecycle },
    {
      id: "inv-movement",
      label: "Stock movement",
      children: [
        { id: "inv-flow", label: "Goods flow", code: "INV03", href: ROUTES.inventory.movements },
        { id: "inv-count", label: "Physical count", code: "INV04", href: ROUTES.inventory.physicalCount },
      ],
    },
    { id: "inv-reorder", label: "Reorder control", code: "INV05", href: ROUTES.inventory.reorder },
  ],
};

export const HR_MENU: MenuNode = {
  id: "hr",
  label: "HR department",
  description: "Employee records, attendance, overtime, leave, talent and payroll.",
  children: [
    { id: "hr-overview", label: "HR overview", code: "HR00", href: ROUTES.hr.overview },
    {
      id: "hr-records",
      label: "Employee master records",
      children: [
        { id: "hr-employees", label: "Employee records", code: "HR01", href: ROUTES.hr.employees },
        { id: "hr-org", label: "Organization chart", code: "HR02", href: ROUTES.hr.organization },
        { id: "hr-departments", label: "Departments", code: "HR09", href: ROUTES.hr.departments },
        { id: "hr-positions", label: "Job positions", code: "HR10", href: ROUTES.hr.positions },
      ],
    },
    { id: "hr-attendance", label: "Time and attendance", code: "HR03", href: ROUTES.hr.attendance },
    { id: "hr-shifts", label: "Work shifts", code: "HR11", href: ROUTES.hr.shifts },
    { id: "hr-overtime", label: "Overtime", code: "HR12", href: ROUTES.hr.overtime },
    { id: "hr-leave", label: "Leave and absence", code: "HR04", href: ROUTES.hr.leave },
    {
      id: "hr-talent",
      label: "Talent management",
      children: [
        { id: "hr-goals", label: "Goals", code: "HR05", href: ROUTES.hr.goals },
        { id: "hr-reviews", label: "Performance reviews", code: "HR06", href: ROUTES.hr.reviews },
        { id: "hr-training", label: "Training", code: "HR07", href: ROUTES.hr.training },
      ],
    },
    {
      id: "hr-pay",
      label: "Payroll",
      children: [
        { id: "hr-payroll", label: "Payroll runs", code: "HR08", href: ROUTES.hr.payroll },
        { id: "hr-payslips", label: "Payslips", code: "HR13", href: ROUTES.hr.payslips },
      ],
    },
  ],
};

export const SALES_MENU: MenuNode = {
  id: "sales",
  label: "Sales department",
  description: "Quotes, orders, customers and invoicing.",
  children: [
    { id: "sal-overview", label: "Sales overview", code: "SAL00", href: ROUTES.sales.overview },
    {
      id: "sal-quoting",
      label: "Quoting and pricing",
      children: [
        { id: "sal-quotes", label: "Quotes", code: "SAL01", href: ROUTES.sales.quotes },
        { id: "sal-pricing", label: "Pricing rules", code: "SAL02", href: ROUTES.sales.pricing },
      ],
    },
    { id: "sal-orders", label: "Sales orders", code: "SAL03", href: ROUTES.sales.orders },
    { id: "sal-fulfillment", label: "Fulfillment handoff", code: "SAL04", href: ROUTES.sales.fulfillment },
    { id: "sal-customers", label: "Customers (CRM)", code: "SAL05", href: ROUTES.sales.customers },
    { id: "sal-billing", label: "Invoicing and billing", code: "SAL06", href: ROUTES.sales.billing },
  ],
};

export const FINANCE_MENU: MenuNode = {
  id: "finance",
  label: "Finance department",
  description: "General ledger, payables, receivables, assets and budgets.",
  children: [
    { id: "fin-overview", label: "Finance overview", code: "FIN00", href: ROUTES.finance.overview },
    {
      id: "fin-gl",
      label: "General ledger",
      children: [
        { id: "fin-accounts", label: "Chart of accounts", code: "FIN01", href: ROUTES.finance.accounts },
        { id: "fin-journal", label: "Journal entries", code: "FIN02", href: ROUTES.finance.journal },
        { id: "fin-trial", label: "Trial balance", code: "FIN03", href: ROUTES.finance.trialBalance },
      ],
    },
    {
      id: "fin-ap",
      label: "Accounts payable",
      children: [
        { id: "fin-payables", label: "Vendor invoices", code: "FIN04", href: ROUTES.finance.payables },
        { id: "fin-payments", label: "Payment schedule", code: "FIN05", href: ROUTES.finance.payments },
      ],
    },
    {
      id: "fin-ar",
      label: "Accounts receivable",
      children: [
        { id: "fin-receivables", label: "Customer billing", code: "FIN06", href: ROUTES.finance.receivables },
        { id: "fin-receipts", label: "Incoming payments", code: "FIN07", href: ROUTES.finance.receipts },
      ],
    },
    { id: "fin-assets", label: "Asset management", code: "FIN08", href: ROUTES.finance.assets },
    { id: "fin-budgets", label: "Budgeting", code: "FIN09", href: ROUTES.finance.budgets },
  ],
};

export const SUPPLIER_MENU: MenuNode = {
  id: "supplier",
  label: "Supplier department",
  description: "Vendors, contracts, purchasing, supplier performance and payment notes.",
  children: [
    { id: "sup-overview", label: "Supplier overview", code: "SUP00", href: ROUTES.supplier.overview },
    {
      id: "sup-srm",
      label: "Vendor database (SRM)",
      children: [
        { id: "sup-suppliers", label: "Suppliers", code: "SUP01", href: ROUTES.supplier.suppliers },
        { id: "sup-contracts", label: "Contracts", code: "SUP02", href: ROUTES.supplier.contracts },
      ],
    },
    {
      id: "sup-purchasing",
      label: "Purchasing",
      children: [
        { id: "sup-reorder", label: "Low stock and reordering", code: "SUP03", href: ROUTES.supplier.reorder },
        { id: "sup-requisitions", label: "Purchase requisitions", code: "SUP04", href: ROUTES.supplier.requisitions },
        { id: "sup-orders", label: "Purchase orders", code: "SUP05", href: ROUTES.supplier.orders },
      ],
    },
    { id: "sup-performance", label: "Performance and compliance", code: "SUP06", href: ROUTES.supplier.performance },
    { id: "sup-receipts", label: "Goods receipt and payment notes", code: "SUP07", href: ROUTES.supplier.receipts },
  ],
};

/** Super Admin only (see SUPER_ADMIN_ONLY_PREFIXES): backed by the /api/admins and /api/roles endpoints. */
export const ADMINISTRATION_MENU: MenuNode = {
  id: "administration",
  label: "Administration",
  description: "Admin accounts and roles. Super Admin only.",
  children: [
    { id: "adm-admins", label: "Admin accounts", code: "ADM01", href: ROUTES.administration.admins },
    { id: "adm-roles", label: "Create role", code: "ADM02", href: ROUTES.administration.roles },
  ],
};

/** Main menu. Every department is built. */
export const MENU: MenuNode[] = [
  INVENTORY_MENU,
  FINANCE_MENU,
  HR_MENU,
  SUPPLIER_MENU,
  SALES_MENU,
  ADMINISTRATION_MENU,
];

/** Demo favorites. TODO: store per user once there is a backend. */
export const FAVORITE_MENU_IDS: readonly string[] = ["inv-stock", "inv-reorder"];

/** Folders that start expanded in the menu tree. */
export const MENU_ROOT_IDS: readonly string[] = ["favorites", "root"];
