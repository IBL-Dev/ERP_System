import type { Metadata } from "next";
import { AdminsView } from "@/features/admin/components/AdminsView";

export const metadata: Metadata = { title: "Admin accounts" };

export default function Page() {
  return <AdminsView />;
}
