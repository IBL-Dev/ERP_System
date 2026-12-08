import type { Metadata } from "next";
import { GoodsReceiptDetailView } from "@/features/supplier/components/GoodsReceiptDetailView";

export const metadata: Metadata = { title: "Goods receipt" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <GoodsReceiptDetailView id={decodeURIComponent(id)} />;
}
