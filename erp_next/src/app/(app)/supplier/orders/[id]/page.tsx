import type { Metadata } from "next";
import { PurchaseOrderDetailView } from "@/features/supplier/components/PurchaseOrderDetailView";

export const metadata: Metadata = { title: "Purchase order" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PurchaseOrderDetailView id={decodeURIComponent(id)} />;
}
