import { useState } from "react";
import { ArrowLeft, ArrowRight, Clock, MapPin, Plus, Utensils } from "lucide-react";
import type { Batch, BatchStatus, Hostel, Restaurant } from "../types.ts";
import {
  formatCountdown,
  getBatchEtaMinutes,
  getFeeForCount,
  getStatusLabel,
} from "../utils/batchMath.ts";
import { FeeLadder } from "./FeeLadder.tsx";

interface HostelDropsViewProps {
  selectedHostel: Hostel;
  hostels: Hostel[];
  restaurants: Restaurant[];
  batches: Batch[];
  onSelectHostel: (hostelId: string) => void;
  onJoinBatch: (batch: Batch) => void;
  onOpenHostWave: () => void;
  onBackToFeed: () => void;
  activeUserBatchId: string | null;
  onOpenTracker: () => void;
}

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

export function HostelDropsView({
  selectedHostel,
  hostels,
  restaurants,
  batches,
  onSelectHostel,
  onJoinBatch,
  onOpenHostWave,
  onBackToFeed,
  activeUserBatchId,
  onOpenTracker,
}: HostelDropsViewProps) {
  const [statusTab, setStatusTab] = useState<"all" | BatchStatus>("all");

  const restaurantMap = new Map(restaurants.map((r) => [r.id, r]));

  const hostelBatches = batches.filter(
    (b) =>
      b.hostelId === selectedHostel.id ||
      b.mergedHostelIds.includes(selectedHostel.id)
  );

  const visibleBatches = hostelBatches.filter(
    (b) => statusTab === "all" || b.status === statusTab
  );

  const nearbyBatches = batches.filter((b) => {
    if (b.status !== "collecting") return false;
    if (
      b.hostelId === selectedHostel.id ||
      b.mergedHostelIds.includes(selectedHostel.id)
    ) {
      return false;
    }
    const target = hostels.find((h) => h.id === b.hostelId);
    return target?.clusterZone === selectedHostel.clusterZone;
  });

  const openCount = hostelBatches.filter((b) => b.status === "collecting").length;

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

        <button
          type="button"
          onClick={onOpenHostWave}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1c1917] hover:bg-[#fc8019] text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Host New Wave for {selectedHostel.shortName}
        </button>
      </div>

      {/* Hostel Header & Block Switcher */}
      <section className="header-festive-bg text-white rounded-3xl p-6 sm:p-10 relative overflow-hidden">
        <div
          className="absolute inset-0 pointer-events-none opacity-15"
          style={{
            backgroundImage: "radial-gradient(#ffffff 1.2px, transparent 1.2px)",
            backgroundSize: "34px 34px",
          }}
        />
        <div className="relative z-10 space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f5e396]">
              <MapPin className="w-3.5 h-3.5" />
              <span>
                {selectedHostel.gateLabel} · {selectedHostel.clusterZone}
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
              {selectedHostel.name} Open Drops
            </h1>
            <p className="text-sm text-white/80 max-w-2xl">
              See every live delivery wave heading straight to {selectedHostel.shortName} ({openCount} open for joins right now) and who&apos;s already riding together.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {hostels.map((h) => {
              const count = batches.filter(
                (b) =>
                  b.status === "collecting" &&
                  (b.hostelId === h.id || b.mergedHostelIds.includes(h.id))
              ).length;
              const active = h.id === selectedHostel.id;
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => onSelectHostel(h.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    active
                      ? "bg-[#fc8019] border-[#fc8019] text-white"
                      : "bg-white/10 border-white/15 text-white/90 hover:bg-white/20"
                  }`}
                >
                  {h.shortName} · {count}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Status Filter + Hostel Waves */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-[#e7e5e0]">
          <h2 className="font-display text-xl font-bold text-[#1c1917]">
            Batches for {selectedHostel.shortName} ({visibleBatches.length})
          </h2>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#f3f1ed]">
            {(
              [
                { id: "all", label: "All" },
                { id: "collecting", label: "Open" },
                { id: "preparing", label: "Preparing" },
                { id: "dispatched", label: "On the Way" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  statusTab === tab.id
                    ? "bg-white text-[#1c1917] shadow-xs"
                    : "text-[#68645e] hover:text-[#1c1917]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {visibleBatches.length === 0 ? (
          <div className="bg-white border border-[#e7e5e0] rounded-2xl p-10 text-center space-y-3">
            <div className="text-base font-semibold text-[#1c1917]">
              No batches in this status for {selectedHostel.shortName} yet.
            </div>
            <p className="text-sm text-[#68645e]">
              Be the first student to open a wave from any KIIT kitchen—your neighbors can join right away.
            </p>
            <button
              type="button"
              onClick={onOpenHostWave}
              className="px-4 py-2 rounded-lg bg-[#fc8019] hover:bg-[#e56f0f] text-white text-sm font-semibold cursor-pointer"
            >
              Start a Wave for {selectedHostel.shortName}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {visibleBatches.map((batch) => {
              const rest = restaurantMap.get(batch.restaurantId);
              if (!rest) return null;
              const feeIfJoin = getFeeForCount(batch.orders.length + 1);
              const isUserBatch = batch.id === activeUserBatchId;

              return (
                <article
                  key={batch.id}
                  className="bg-white border border-[#e7e5e0] rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  <div className="p-5 space-y-4">
                    <div className="flex items-start gap-4">
                      <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#f3f1ed] shrink-0">
                        <Photo
                          src={rest.imageUrl}
                          alt={rest.name}
                          fallbackHue={rest.fallbackHue}
                        />
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-display text-base font-bold text-[#1c1917] truncate">
                            {rest.name}
                          </h3>
                          {batch.status === "collecting" && (
                            <span className="font-mono text-xs font-semibold text-[#b45309] tabular-nums inline-flex items-center gap-1 shrink-0">
                              <Clock className="w-3 h-3" />
                              {formatCountdown(batch.secondsLeft)}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#68645e] tabular-nums">
                          Batch {batch.code} · {getStatusLabel(batch.status)} · ~
                          {getBatchEtaMinutes(batch, rest)} min
                        </div>
                        <div className="text-xs text-[#68645e] truncate">
                          {batch.orders
                            .map((o) => `${o.studentName.split(" ")[0]} (${o.roomLabel})`)
                            .join(", ")}
                        </div>
                      </div>
                    </div>

                    <FeeLadder orderCount={batch.orders.length} />
                  </div>

                  <div className="px-5 pb-5">
                    {batch.status === "collecting" ? (
                      <button
                        type="button"
                        onClick={() => onJoinBatch(batch)}
                        className="w-full py-2.5 px-4 rounded-xl bg-[#fc8019] hover:bg-[#e56f0f] text-white text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span>Join Batch {batch.code}</span>
                        <span className="font-mono text-xs tabular-nums">
                          {feeIfJoin === 0 ? "₹0 fee" : `₹${feeIfJoin} fee`}
                        </span>
                      </button>
                    ) : isUserBatch ? (
                      <button
                        type="button"
                        onClick={onOpenTracker}
                        className="w-full py-2.5 px-4 rounded-xl bg-[#fff4ea] text-[#fc8019] hover:bg-[#fc8019] hover:text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        Track Live Batch
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    ) : (
                      <div className="py-2 text-center text-xs font-medium text-[#68645e]">
                        Window closed · {getStatusLabel(batch.status)}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Nearby Cluster Waves */}
      {nearbyBatches.length > 0 && (
        <section className="space-y-4 pt-4 border-t border-[#e7e5e0]">
          <div className="space-y-0.5">
            <h2 className="font-display text-lg font-bold text-[#1c1917]">
              Nearby waves in {selectedHostel.clusterZone}
            </h2>
            <p className="text-xs text-[#68645e]">
              Just a 2-minute walk from {selectedHostel.shortName} if you want to hop onto an adjacent drop.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {nearbyBatches.map((batch) => {
              const rest = restaurantMap.get(batch.restaurantId);
              const hostel = hostels.find((h) => h.id === batch.hostelId);
              if (!rest || !hostel) return null;
              const feeIfJoin = getFeeForCount(batch.orders.length + 1);
              return (
                <div
                  key={batch.id}
                  className="bg-white border border-[#e7e5e0] rounded-xl p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm font-bold text-[#1c1917] truncate">
                      {rest.name}
                    </div>
                    <div className="text-xs text-[#68645e] tabular-nums">
                      {hostel.shortName} · {batch.code} · {batch.orders.length} orders ·{" "}
                      {feeIfJoin === 0 ? "₹0" : `₹${feeIfJoin}`} fee
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onJoinBatch(batch)}
                    className="px-3 py-1.5 rounded-lg bg-[#f3f1ed] hover:bg-[#fc8019] text-[#1c1917] hover:text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer"
                  >
                    Join
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
