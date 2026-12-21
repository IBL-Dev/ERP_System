import type { Metadata } from "next";
import { RolesView } from "@/features/admin/components/RolesView";

export const metadata: Metadata = { title: "Create role" };

export default function Page() {
  return <RolesView />;
}
