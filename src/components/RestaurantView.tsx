import { useState } from "react";
import { Check, ChefHat, Clock, Bike } from "lucide-react";
import type { Batch, BatchStatus, Hostel, Restaurant } from "../types.ts";
import {
  formatCountdown,
  formatCurrency,
  getBatchItemCount,
  getBatchTotalValue,
  getStatusLabel,
} from "../utils/batchMath.ts";

interface RestaurantViewProps {
  restaurants: Restaurant[];
  hostels: Hostel[];
  batches: Batch[];
  onAdvanceBatchStatus: (batchId: string, nextStatus: BatchStatus) => void;
}

export function RestaurantView({
  restaurants,
  hostels,
  batches,
  onAdvanceBatchStatus,
}: RestaurantViewProps) {
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string>("all");
  const hostelMap = new Map(hostels.map((h) => [h.id, h]));
  const restaurantMap = new Map(restaurants.map((r) => [r.id, r]));

  const visibleBatches = batches
    .filter((b) => selectedRestaurantId === "all" || b.restaurantId === selectedRestaurantId)
    .sort((a, b) => {
      const order: Record<BatchStatus, number> = {
        preparing: 0,
        collecting: 1,
        dispatched: 2,
        delivered: 3,
      };
      return order[a.status] - order[b.status];
    });

  const activeBatches = visibleBatches.filter((b) => b.status !== "delivered");
  const totalOrdersGrouped = visibleBatches.reduce((sum, b) => sum + b.orders.length, 0);
  const totalRevenue = visibleBatches.reduce((sum, b) => sum + getBatchTotalValue(b), 0);
  const avgBatchValue =
    visibleBatches.length > 0 ? totalRevenue / visibleBatches.length : 0;
  const avgSoloValue =
    totalOrdersGrouped > 0 ? totalRevenue / totalOrdersGrouped : 0;
  const preparingCount = visibleBatches.filter((b) => b.status === "preparing").length;

  return (
    <div className="space-y-8">
      {/* Header & Kitchen Filter */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="text-xs font-medium text-[#68645e]">
            Restaurant Partner Kitchen Board
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#1c1917] balance-text">
            Consolidated batch tickets instead of scattered solo orders.
          </h1>
          <p className="text-sm text-[#68645e] max-w-2xl">
            Identical dishes from the same hostel drop wave are aggregated into one synchronized prep ticket so your kitchen fires once and hands off together.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#f3f1ed] self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setSelectedRestaurantId("all")}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedRestaurantId === "all"
                ? "bg-white text-[#1c1917] shadow-xs"
                : "text-[#68645e] hover:text-[#1c1917]"
            }`}
          >
            All Kitchens
          </button>
          {restaurants.map((rest) => (
            <button
              key={rest.id}
              type="button"
              onClick={() => setSelectedRestaurantId(rest.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedRestaurantId === rest.id
                  ? "bg-white text-[#1c1917] shadow-xs"
                  : "text-[#68645e] hover:text-[#1c1917]"
              }`}
            >
              {rest.name.split(" ")[0]}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 py-5 border-y border-[#e7e5e0]">
        <div>
          <div className="font-mono text-2xl font-semibold text-[#1c1917] tabular-nums">
            {activeBatches.length}
          </div>
          <div className="text-xs text-[#68645e] mt-1">
            Active batch tickets ({totalOrdersGrouped} student orders)
          </div>
        </div>
        <div>
          <div className="font-mono text-2xl font-semibold text-[#fc8019] tabular-nums">
            {formatCurrency(avgBatchValue)}
          </div>
          <div className="text-xs text-[#68645e] mt-1 tabular-nums">
            Avg batch value (vs {formatCurrency(avgSoloValue)} solo)
          </div>
        </div>
        <div>
          <div className="font-mono text-2xl font-semibold text-[#1c1917] tabular-nums">
            {preparingCount}
          </div>
          <div className="text-xs text-[#68645e] mt-1">
            Currently firing on line
          </div>
        </div>
        <div>
          <div className="font-mono text-2xl font-semibold text-[#15803d] tabular-nums">
            {totalOrdersGrouped > 0
              ? `${Math.max(0, totalOrdersGrouped - visibleBatches.length)}`
              : "0"}
          </div>
          <div className="text-xs text-[#68645e] mt-1">
            Extra rider pickups avoided
          </div>
        </div>
      </div>

      {/* Consolidated Batch Tickets Grid */}
      {visibleBatches.length === 0 ? (
        <div className="bg-white border border-[#e7e5e0] rounded-2xl p-10 text-center text-sm text-[#68645e]">
          No batch tickets for this kitchen right now.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleBatches.map((batch) => {
            const restaurant = restaurantMap.get(batch.restaurantId);
            const hostel = hostelMap.get(batch.hostelId);
            const batchValue = getBatchTotalValue(batch);
            const totalItems = getBatchItemCount(batch);

            const aggregatedDishes = new Map<
              string,
              { name: string; quantity: number; isVeg: boolean }
            >();
            for (const order of batch.orders) {
              for (const item of order.items) {
                const existing = aggregatedDishes.get(item.menuItemId);
                if (existing) {
                  existing.quantity += item.quantity;
                } else {
                  aggregatedDishes.set(item.menuItemId, {
                    name: item.name,
                    quantity: item.quantity,
                    isVeg: item.isVeg,
                  });
                }
              }
            }

            const statusColor =
              batch.status === "delivered"
                ? "text-[#15803d]"
                : batch.status === "dispatched"
                ? "text-[#15803d]"
                : batch.status === "preparing"
                ? "text-[#fc8019]"
                : "text-[#b45309]";

            return (
              <article
                key={batch.id}
                className="bg-white border border-[#e7e5e0] rounded-2xl p-5 flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#e7e5e0]">
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-display text-base font-bold text-[#1c1917] truncate">
                        Batch {batch.code} · {hostel?.shortName}
                        {batch.mergedHostelIds.length > 0
                          ? ` + ${batch.mergedHostelIds
                              .map((id) => hostelMap.get(id)?.shortName)
                              .filter(Boolean)
                              .join(", ")}`
                          : ""}
                      </div>
                      <div className="text-xs text-[#68645e] truncate">
                        {restaurant?.name} · {batch.orders.length} students ·{" "}
                        {totalItems} items
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className={`text-xs font-semibold ${statusColor}`}>
                        {getStatusLabel(batch.status)}
                      </div>
                      {batch.status === "collecting" && (
                        <div className="font-mono text-xs text-[#68645e] tabular-nums inline-flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3" />
                          {formatCountdown(batch.secondsLeft)}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Consolidated Prep List */}
                  <div className="space-y-2">
                    <div className="text-xs font-medium text-[#68645e]">
                      Aggregated kitchen items
                    </div>
                    <ul className="divide-y divide-[#f3f1ed]">
                      {Array.from(aggregatedDishes.values()).map((dish) => (
                        <li
                          key={dish.name}
                          className="py-2 flex items-center justify-between gap-3 text-sm"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-2.5 h-2.5 rounded-[2px] border flex items-center justify-center shrink-0 ${
                                dish.isVeg
                                  ? "border-[#15803d]"
                                  : "border-[#b91c1c]"
                              }`}
                              title={dish.isVeg ? "Vegetarian" : "Non-vegetarian"}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  dish.isVeg ? "bg-[#15803d]" : "bg-[#b91c1c]"
                                }`}
                              />
                            </span>
                            <span className="text-[#1c1917] truncate">
                              {dish.name}
                            </span>
                          </div>
                          <span className="font-mono text-sm font-semibold text-[#1c1917] tabular-nums shrink-0">
                            {dish.quantity}×
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-2 border-t border-[#f3f1ed] tabular-nums">
                    <span className="text-[#68645e]">Consolidated order value</span>
                    <span className="font-mono font-semibold text-[#1c1917]">
                      {formatCurrency(batchValue)}
                    </span>
                  </div>
                </div>

                {/* Action Footer */}
                <div>
                  {batch.status === "collecting" && (
                    <button
                      type="button"
                      onClick={() => onAdvanceBatchStatus(batch.id, "preparing")}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#1c1917] hover:bg-[#fc8019] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <ChefHat className="w-3.5 h-3.5" />
                      Lock Window & Start Prep
                    </button>
                  )}
                  {batch.status === "preparing" && (
                    <button
                      type="button"
                      onClick={() => onAdvanceBatchStatus(batch.id, "dispatched")}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#fc8019] hover:bg-[#e56f0f] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Bike className="w-3.5 h-3.5" />
                      Mark Ready & Dispatch Rider
                    </button>
                  )}
                  {batch.status === "dispatched" && (
                    <button
                      type="button"
                      onClick={() => onAdvanceBatchStatus(batch.id, "delivered")}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#ecfdf3] hover:bg-[#15803d] text-[#15803d] hover:text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Confirm Gate Handoff
                    </button>
                  )}
                  {batch.status === "delivered" && (
                    <div className="py-2 text-center text-xs font-medium text-[#15803d]">
                      Completed · Dropped at {hostel?.gateLabel}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
