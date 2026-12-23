"use client";

import { useEffect, useState } from "react";
import type { StockItem } from "@/common/type";
import { setAuthState } from "@/features/session/authStore";
import { ApiError, apiFetch } from "@/lib/api";

type ApiItem = Omit<StockItem, "qty"> & { id: number; quantity: number };

export function useStockItems() {
  const [items, setItems] = useState<(StockItem & { id: number })[]>([]);
  const [message, setMessage] = useState("Loading stock…");

  const [version, setVersion] = useState(0);

  useEffect(() => {
    (async () => {
      const all: ApiItem[] = [];
      for (let page = 1; ; page++) {
        const body = await apiFetch<{ items: ApiItem[]; total: number }>(`/api/inventory/items?limit=100&page=${page}`);
        all.push(...body.items);
        if (!body.items.length || all.length >= body.total) break;
      }
      setItems(all.map((i) => ({ ...i, qty: { available: i.quantity, reserved: 0, damaged: 0, inTransit: 0 } })));
      setMessage("No items match your search.");
    })().catch((error) => {
      if (error instanceof ApiError && error.status === 401) setAuthState({ status: "unauthenticated" });
      setMessage(error instanceof ApiError ? error.message : "Could not load stock.");
    });
  }, [version]);

  return { items, message, reload: () => setVersion((v) => v + 1) };
}
