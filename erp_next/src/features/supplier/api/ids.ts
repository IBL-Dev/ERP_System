/** The screens show codes such as S-001; the database uses plain numbers. */
const pad = (n: number, size: number) => String(n).padStart(size, "0");

export const code = {
  supplier: (n: number) => `S-${pad(n, 3)}`,
  contract: (n: number) => `SC-${pad(n, 3)}`,
  requisition: (n: number) => `PR-${1000 + n}`,
  order: (n: number) => `PO-${4500 + n}`,
  line: (n: number) => `OI-${7000 + n}`,
  receipt: (n: number) => `RC-${1000 + n}`,
  note: (n: number) => `PN-${8000 + n}`,
  performance: (n: number) => `SP-${pad(n, 3)}`,
  movement: (n: number) => `GF-${n}`,
  warehouse: (n: number) => `WH-${pad(n, 2)}`,
  user: (n: number) => `U-${n}`,
};

/** The number inside a code, or 0 (which the backend rejects) when there is none. */
const digits = (value: string) => Number(value.split("-").pop()) || 0;

export const num = {
  identity: (n: number) => n,
  supplier: digits,
  contract: digits,
  requisition: (v: string) => digits(v) - 1000,
  order: (v: string) => digits(v) - 4500,
  line: (v: string) => digits(v) - 7000,
  receipt: (v: string) => digits(v) - 1000,
  note: (v: string) => digits(v) - 8000,
  performance: digits,
  warehouse: digits,
  user: digits,
};
