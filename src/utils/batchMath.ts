import type { Batch, Hostel, Restaurant, SoloOrder } from "../types.ts";

export const SOLO_DELIVERY_FEE = 45;

export interface FeeTier {
  minOrders: number;
  maxOrders: number | null;
  fee: number;
  label: string;
  savingsPerStudent: number;
}

export const FEE_TIERS: FeeTier[] = [
  { minOrders: 1, maxOrders: 1, fee: 45, label: "Solo", savingsPerStudent: 0 },
  { minOrders: 2, maxOrders: 3, fee: 25, label: "2–3 orders", savingsPerStudent: 20 },
  { minOrders: 4, maxOrders: 5, fee: 12, label: "4–5 orders", savingsPerStudent: 33 },
  { minOrders: 6, maxOrders: null, fee: 0, label: "6+ Free", savingsPerStudent: 45 },
];

export function getFeeForCount(orderCount: number): number {
  if (orderCount >= 6) return 0;
  if (orderCount >= 4) return 12;
  if (orderCount >= 2) return 25;
  return SOLO_DELIVERY_FEE;
}

export function getNextTierInfo(orderCount: number): {
  nextFee: number;
  ordersNeeded: number;
  label: string;
} | null {
  if (orderCount >= 6) return null;
  if (orderCount >= 4) {
    return {
      nextFee: 0,
      ordersNeeded: 6 - orderCount,
      label: "Free delivery",
    };
  }
  if (orderCount >= 2) {
    return {
      nextFee: 12,
      ordersNeeded: 4 - orderCount,
      label: "₹12 fee tier",
    };
  }
  return {
    nextFee: 25,
    ordersNeeded: 2 - orderCount,
    label: "₹25 fee tier",
  };
}

export function getTierProgressPercent(orderCount: number): number {
  return Math.min(100, Math.round((Math.max(orderCount, 0) / 6) * 100));
}

export function formatCurrency(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function getBatchTotalValue(batch: Batch): number {
  return batch.orders.reduce((sum, order) => sum + order.subtotal, 0);
}

export function getBatchItemCount(batch: Batch): number {
  return batch.orders.reduce(
    (sum, order) => sum + order.items.reduce((itemSum, item) => itemSum + item.quantity, 0),
    0
  );
}

export function getBatchEtaMinutes(batch: Batch, restaurant?: Restaurant): number {
  const prep = restaurant ? restaurant.avgPrepMins : 18;
  const travel = restaurant ? Math.round(restaurant.distanceKm * 4) : 8;
  if (batch.status === "delivered") return 0;
  if (batch.status === "dispatched") return Math.max(3, travel - 2);
  if (batch.status === "preparing") return prep + travel - 5;
  return Math.ceil(batch.secondsLeft / 60) + prep + travel;
}

export function getStatusLabel(status: Batch["status"]): string {
  switch (status) {
    case "collecting":
      return "Open for joins";
    case "preparing":
      return "Preparing together";
    case "dispatched":
      return "Out for hostel gate";
    case "delivered":
      return "Delivered";
  }
}

export function computeCampusMetrics(
  batches: Batch[],
  soloOrders: SoloOrder[],
  hostels: Hostel[]
) {
  const hostelMap = new Map(hostels.map((h) => [h.id, h]));

  const totalBatchedOrders = batches.reduce((sum, b) => sum + b.orders.length, 0);
  const activeBatchesCount = batches.filter((b) => b.status !== "delivered").length;
  const tripsWithoutBatching = totalBatchedOrders + soloOrders.length;
  const tripsWithBatching = batches.length + soloOrders.length;
  const tripsEliminated = Math.max(0, tripsWithoutBatching - tripsWithBatching);

  const studentSavingsTotal = batches.reduce((sum, batch) => {
    const fee = getFeeForCount(batch.orders.length);
    return sum + (SOLO_DELIVERY_FEE - fee) * batch.orders.length;
  }, 0);

  const distanceSavedKm = batches.reduce((sum, batch) => {
    const hostel = hostelMap.get(batch.hostelId);
    const dist = hostel ? hostel.distanceFromCorridorKm : 1.4;
    const savedTrips = Math.max(0, batch.orders.length - 1);
    return sum + savedTrips * dist;
  }, 0);

  const avgBatchSize =
    batches.length > 0 ? totalBatchedOrders / batches.length : 0;

  return {
    totalBatchedOrders,
    activeBatchesCount,
    tripsEliminated,
    studentSavingsTotal,
    distanceSavedKm: Number(distanceSavedKm.toFixed(1)),
    avgBatchSize: Number(avgBatchSize.toFixed(1)),
  };
}
