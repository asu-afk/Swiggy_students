import { useState } from "react";
import { ArrowLeft, Clock, Tag, Utensils } from "lucide-react";
import type { Batch, Hostel, Restaurant } from "../types.ts";
import {
  FEE_TIERS,
  formatCountdown,
  formatCurrency,
  getFeeForCount,
  SOLO_DELIVERY_FEE,
} from "../utils/batchMath.ts";
import { FeeLadder } from "./FeeLadder.tsx";

interface BatchDealsViewProps {
  selectedHostel: Hostel;
  hostels: Hostel[];
  restaurants: Restaurant[];
  batches: Batch[];
  onJoinBatch: (batch: Batch) => void;
  onBackToFeed: () => void;
}

type DealFilter = "all" | "free" | "almost-free";

function Photo({
  src,
  alt,
  fallbackHue,
}: {
  src: string;
  alt: string;
  fallbackHue: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div
        className={`w-full h-full bg-gradient-to-br ${fallbackHue} flex items-center justify-center text-[#68645e]`}
      >
        <Utensils className="w-6 h-6 opacity-60" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover"
    />
  );
}

export function BatchDealsView({
  selectedHostel,
  hostels,
  restaurants,
  batches,
  onJoinBatch,
  onBackToFeed,
}: BatchDealsViewProps) {
  const [filter, setFilter] = useState<DealFilter>("all");
  const restaurantMap = new Map(restaurants.map((r) => [r.id, r]));
  const hostelMap = new Map(hostels.map((h) => [h.id, h]));

  const openBatches = batches
    .filter((b) => b.status === "collecting")
    .sort((a, b) => b.orders.length - a.orders.length);

  const visibleDeals = openBatches.filter((batch) => {
    const nextFee = getFeeForCount(batch.orders.length + 1);
    if (filter === "free") return nextFee === 0;
    if (filter === "almost-free") return batch.orders.length >= 3 && nextFee > 0;
    return true;
  });

  const totalLiveSavings = openBatches.reduce((sum, b) => {
    const fee = getFeeForCount(b.orders.length);
    return sum + (SOLO_DELIVERY_FEE - fee) * b.orders.length;
  }, 0);

  const freeCount = openBatches.filter(
    (b) => getFeeForCount(b.orders.length + 1) === 0
  ).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToFeed}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#68645e] hover:text-[#1c1917] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Batches
        </button>
        <span className="text-xs text-[#68645e]">
          {selectedHostel.name} · {selectedHostel.gateLabel}
        </span>
      </div>

      {/* Hero Banner */}
      <section className="header-festive-bg text-white rounded-3xl p-6 sm:p-10 relative overflow-hidden">
        <div
          className="absolute inset-0 pointer-events-none opacity-15"
          style={{
            backgroundImage: "radial-gradient(#ffffff 1.2px, transparent 1.2px)",
            backgroundSize: "34px 34px",
          }}
        />
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#f5e396]">
              <Tag className="w-4 h-4" />
              <span>Merriest Batch Deals</span>
            </div>
            <h1 className="font-festive text-3xl sm:text-4xl font-black text-[#f5e396] leading-[1.08]">
              Save up to ₹45 on every hostel order.
            </h1>
            <p className="text-sm text-white/80 max-w-xl leading-relaxed">
              Delivery fees drop automatically for every student in the batch as more KIIT neighbors join before the countdown closes.
            </p>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-4">
            <div className="rounded-2xl bg-white/10 border border-white/15 p-4">
              <div className="font-mono text-2xl font-bold text-[#f5e396] tabular-nums">
                {formatCurrency(totalLiveSavings)}
              </div>
              <div className="text-xs text-white/75 mt-1">
                Live savings across KIIT
              </div>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 p-4">
              <div className="font-mono text-2xl font-bold text-white tabular-nums">
                {freeCount}
              </div>
              <div className="text-xs text-white/75 mt-1">
                Batches unlocking ₹0 fee
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Tier Savings Ladder Reference */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {FEE_TIERS.map((tier) => (
          <div
            key={tier.label}
            className="bg-white border border-[#e7e5e0] rounded-2xl p-5 space-y-1.5"
          >
            <div className="text-xs font-medium text-[#68645e]">{tier.label}</div>
            <div
              className={`font-mono text-2xl font-bold tabular-nums ${
                tier.fee === 0 ? "text-[#15803d]" : "text-[#1c1917]"
              }`}
            >
              {tier.fee === 0 ? "FREE" : `₹${tier.fee}`}
            </div>
            <div className="text-xs text-[#68645e] tabular-nums">
              {tier.savingsPerStudent === 0
                ? "Standard solo delivery"
                : `Save ₹${tier.savingsPerStudent} per student`}
            </div>
          </div>
        ))}
      </section>

      {/* Filter Bar + Deals Grid */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-[#e7e5e0]">
          <h2 className="font-display text-xl font-bold text-[#1c1917]">
            Highest-Saving Open Batches
          </h2>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#f3f1ed]">
            {(
              [
                { id: "all", label: "All Deals" },
                { id: "free", label: "₹0 Free" },
                { id: "almost-free", label: "Almost Free" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  filter === tab.id
                    ? "bg-white text-[#1c1917] shadow-xs"
                    : "text-[#68645e] hover:text-[#1c1917]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {visibleDeals.length === 0 ? (
          <div className="bg-white border border-[#e7e5e0] rounded-2xl p-10 text-center space-y-3">
            <p className="text-sm text-[#68645e]">
              No batches match this deal tier right now.
            </p>
            <button
              type="button"
              onClick={() => setFilter("all")}
              className="px-4 py-2 rounded-lg bg-[#fc8019] hover:bg-[#e56f0f] text-white text-xs font-semibold cursor-pointer"
            >
              Show All Deals
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleDeals.map((batch) => {
              const rest = restaurantMap.get(batch.restaurantId);
              const hostel = hostelMap.get(batch.hostelId);
              if (!rest || !hostel) return null;
              const feeIfJoin = getFeeForCount(batch.orders.length + 1);
              const saving = SOLO_DELIVERY_FEE - feeIfJoin;

              return (
                <article
                  key={batch.id}
                  className="bg-white border border-[#e7e5e0] rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="relative h-44 bg-[#f3f1ed]">
                      <Photo
                        src={rest.imageUrl}
                        alt={rest.name}
                        fallbackHue={rest.fallbackHue}
                      />
                      <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/80 to-transparent" />
                      <div className="absolute bottom-3 inset-x-4 flex items-end justify-between text-white">
                        <div>
                          <div className="text-[11px] font-semibold text-[#f5e396]">
                            Save ₹{saving} vs solo
                          </div>
                          <h3 className="font-display text-lg font-bold leading-tight">
                            {rest.name}
                          </h3>
                        </div>
                        <span className="font-mono text-xs tabular-nums inline-flex items-center gap-1 bg-black/55 px-2 py-1 rounded-md">
                          <Clock className="w-3 h-3" />
                          {formatCountdown(batch.secondsLeft)}
                        </span>
                      </div>
                    </div>

                    <div className="p-5 space-y-4">
                      <div className="text-xs text-[#68645e] tabular-nums">
                        Batch {batch.code} · {hostel.shortName} · {batch.orders.length} orders active
                      </div>
                      <FeeLadder
                        orderCount={batch.orders.length}
                        previewCount={batch.orders.length + 1}
                      />
                    </div>
                  </div>

                  <div className="px-5 pb-5">
                    <button
                      type="button"
                      onClick={() => onJoinBatch(batch)}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#fc8019] hover:bg-[#e56f0f] text-white text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <span>Join & Save ₹{saving}</span>
                      <span className="font-mono text-xs tabular-nums">
                        {feeIfJoin === 0 ? "FREE" : `₹${feeIfJoin} fee`}
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
