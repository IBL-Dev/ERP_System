"use client";

import { useMemo, useState } from "react";
import { DEMO_TODAY } from "@/common/const";
import type { Column, Employee, Payslip, SelectOption } from "@/common/type";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { FilterBar } from "@/components/ui/FilterBar";
import { Notice } from "@/components/ui/Notice";
import { PageHeader } from "@/components/ui/PageHeader";
import { SearchInput } from "@/components/ui/SearchInput";
import { Select } from "@/components/ui/Select";
import { formatDate } from "@/lib/date";
import { downloadFile, PDF_MIME, ZIP_MIME } from "@/lib/files/download";
import { printPdf } from "@/lib/files/pdf";
import { createZip } from "@/lib/files/zip";
import { formatMoney } from "@/lib/format";
import { useHr } from "../HrProvider";
import { computePayslip, onPayroll } from "../payroll";
import { buildPayslipPdf, payslipFileName } from "../payslipPdf";
import { departmentName, fullName, positionName } from "../utils";
import { EmployeeLink } from "./EmployeeLink";

type Row = { employee: Employee; slip: Payslip };

export function PayslipsView() {
  const { employees, departments, positions, leave, overtime, payrollRuns } = useHr();
  const [runId, setRunId] = useState(payrollRuns[0]?.id ?? "");
  const [dept, setDept] = useState("all");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const run = payrollRuns.find((r) => r.id === runId) ?? payrollRuns[0];

  const rows: Row[] = useMemo(() => {
    if (!run) return [];
    const q = query.trim().toLowerCase();
    return onPayroll(employees, run)
      .filter((e) => (dept === "all" || e.department === dept) && (!q || `${e.id} ${fullName(e)}`.toLowerCase().includes(q)))
      .map((employee) => ({ employee, slip: computePayslip(employee, leave, overtime, run) }));
  }, [employees, leave, overtime, run, dept, query]);

  const pdfFor = ({ employee, slip }: Row): Uint8Array =>
    buildPayslipPdf({
      slip,
      employeeName: fullName(employee),
      department: departmentName(departments, employee.department),
      position: positionName(positions, employee.positionId),
      periodStart: run!.periodStart,
      periodEnd: run!.periodEnd,
      generatedOn: DEMO_TODAY,
    });

  const downloadOne = (row: Row) => {
    downloadFile(payslipFileName(row.employee.id, fullName(row.employee)), pdfFor(row), PDF_MIME);
    setNotice(`Downloaded the payslip for ${fullName(row.employee)}.`);
  };

  const downloadAll = () => {
    if (!run || rows.length === 0) return;
    const entries = rows.map((row) => ({ name: payslipFileName(row.employee.id, fullName(row.employee)), data: pdfFor(row) }));
    const scope = dept === "all" ? "all-departments" : departmentName(departments, dept).replace(/\s+/g, "_");
    downloadFile(`payslips_${scope}_${run.periodStart}_to_${run.periodEnd}.zip`, createZip(entries), ZIP_MIME);
    setNotice(`Downloaded ${entries.length} payslip${entries.length === 1 ? "" : "s"} as one ZIP file.`);
  };

  const runOptions: SelectOption[] = payrollRuns.map((r) => ({ value: r.id, label: `${r.id}: ${formatDate(r.periodStart)} to ${formatDate(r.periodEnd)}` }));
  const departmentOptions: SelectOption[] = [{ value: "all", label: "All departments" }, ...departments.map((d) => ({ value: d.id, label: d.name }))];

  const columns: Column<Row>[] = [
    { key: "empId", header: "Employee ID", cell: (r) => r.employee.id, sortValue: (r) => r.employee.id },
    { key: "emp", header: "Employee", cell: (r) => <EmployeeLink id={r.employee.id} />, sortValue: (r) => fullName(r.employee) },
    { key: "dept", header: "Department", cell: (r) => departmentName(departments, r.employee.department), sortValue: (r) => departmentName(departments, r.employee.department) },
    { key: "basic", header: "Basic salary", align: "right", cell: (r) => formatMoney(r.slip.basic), sortValue: (r) => r.slip.basic },
    { key: "allow", header: "Allowances", align: "right", cell: (r) => formatMoney(r.slip.allowance), sortValue: (r) => r.slip.allowance },
    { key: "ded", header: "Deductions", align: "right", cell: (r) => formatMoney(r.slip.totalDeductions), sortValue: (r) => r.slip.totalDeductions },
    { key: "net", header: "Net salary", align: "right", cell: (r) => <strong>{formatMoney(r.slip.net)}</strong>, sortValue: (r) => r.slip.net },
    {
      key: "actions",
      header: "Payslip",
      cell: (r) => (
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => printPdf(pdfFor(r))}>Print</Button>
          <Button size="sm" variant="secondary" onClick={() => downloadOne(r)}>Download PDF</Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Payslips"
        code="HR13"
        description="Print or download a payslip as a PDF, or download every payslip in a department as one ZIP file."
        actions={
          <Button onClick={downloadAll} disabled={rows.length === 0}>
            {dept === "all" ? "Download all (ZIP)" : `Download ${departmentName(departments, dept)} (ZIP)`}
          </Button>
        }
      />

      <Notice>{notice}</Notice>

      {!run ? (
        <p className="text-sm text-ink-muted">There is no payroll run yet. Create one under Payroll first.</p>
      ) : (
        <>
          <FilterBar>
            <Select variant="filter" id="ps-run" label="Payroll run" value={run.id} onChange={setRunId} options={runOptions} />
            <Select variant="filter" id="ps-dept" label="Department" value={dept} onChange={setDept} options={departmentOptions} />
            <SearchInput id="ps-search" label="Search employees" value={query} onChange={setQuery} placeholder="Search name or ID" />
          </FilterBar>
          <p className="mb-3 text-sm text-ink-muted">
            Pay period {formatDate(run.periodStart)} to {formatDate(run.periodEnd)}. Allowances exclude overtime, which is added on the payslip.
          </p>
          <DataTable caption="Payslips" columns={columns} rows={rows} rowKey={(r) => r.employee.id} empty="No employees match this selection." paginate />
        </>
      )}
    </>
  );
}
