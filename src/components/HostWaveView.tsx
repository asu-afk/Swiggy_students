import { useState } from "react";
import { ArrowLeft, Plus, Utensils } from "lucide-react";
import type { Batch, Hostel, Restaurant } from "../types.ts";
import { formatCurrency, getFeeForCount } from "../utils/batchMath.ts";

interface HostWaveViewProps {
  selectedHostel: Hostel;
  hostels: Hostel[];
  restaurants: Restaurant[];
  batches: Batch[];
  onSelectHostel: (hostelId: string) => void;
  onStartNewBatch: (restaurant: Restaurant, windowSecs: number) => void;
  onJoinBatch: (batch: Batch) => void;
  onBackToFeed: () => void;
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
        <Utensils className="w-7 h-7 opacity-60" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
    />
  );
}

export function HostWaveView({
  selectedHostel,
  hostels,
  restaurants,
  batches,
  onSelectHostel,
  onStartNewBatch,
  onJoinBatch,
  onBackToFeed,
}: HostWaveViewProps) {
  const [windowSecs, setWindowSecs] = useState<number>(600);

  const openBatches = batches.filter((b) => b.status === "collecting");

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
      </div>

      {/* Wave Setup Hero */}
      <section className="header-festive-bg text-white rounded-3xl p-6 sm:p-10 relative overflow-hidden">
        <div
          className="absolute inset-0 pointer-events-none opacity-15"
          style={{
            backgroundImage: "radial-gradient(#ffffff 1.2px, transparent 1.2px)",
            backgroundSize: "34px 34px",
          }}
        />
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-7 space-y-3">
            <div className="text-xs font-semibold text-[#f5e396]">
              Host Your Hostel Wave · KIIT
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight balance-text">
              Start a new batch drop for {selectedHostel.name}.
            </h1>
            <p className="text-sm text-white/80 max-w-xl leading-relaxed">
              Choose your hostel block and how long peers can join. Once 6 orders pile in, everyone rides for ₹0 delivery.
            </p>
          </div>

          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1.5 text-xs">
              <span className="font-medium text-white/75">Target hostel gate</span>
              <select
                value={selectedHostel.id}
                onChange={(e) => onSelectHostel(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-white text-[#1c1917] text-sm font-semibold cursor-pointer"
              >
                {hostels.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} · {h.gateLabel}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1.5 text-xs">
              <span className="font-medium text-white/75">Peer join window</span>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/10 border border-white/15">
                {[600, 900, 1200].map((secs) => (
                  <button
                    key={secs}
                    type="button"
                    onClick={() => setWindowSecs(secs)}
                    className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      windowSecs === secs
                        ? "bg-[#fc8019] text-white"
                        : "text-white/85 hover:bg-white/10"
                    }`}
                  >
                    {secs / 60}m
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Kitchen Picker Grid */}
      <section className="space-y-5">
        <div className="space-y-1 pb-3 border-b border-[#e7e5e0]">
          <h2 className="font-display text-xl font-bold text-[#1c1917]">
            Pick a campus kitchen to open your wave
          </h2>
          <p className="text-sm text-[#68645e]">
            If a batch is already open for {selectedHostel.shortName}, you can hop right in and lower the fee immediately.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {restaurants.map((rest) => {
            const existingBatch = openBatches.find(
              (b) =>
                b.restaurantId === rest.id && b.hostelId === selectedHostel.id
            );
            const bestseller = rest.menu.find((m) => m.bestseller) ?? rest.menu[0];

            return (
              <article
                key={rest.id}
                className="group bg-white border border-[#e7e5e0] rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-[4/3] bg-[#f3f1ed] overflow-hidden">
                    <Photo
                      src={rest.imageUrl}
                      alt={rest.name}
                      fallbackHue={rest.fallbackHue}
                    />
                    <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/80 to-transparent" />
                    <div className="absolute bottom-3 inset-x-4 text-white">
                      <div className="text-[11px] text-white/85 tabular-nums">
                        {rest.avgPrepMins} min prep · {rest.distanceKm} km · {rest.rating.toFixed(1)}
                      </div>
                      <h3 className="font-display text-lg font-bold leading-tight">
                        {rest.name}
                      </h3>
                    </div>
                  </div>

                  <div className="p-5 space-y-2">
                    <div className="text-xs text-[#68645e]">{rest.cuisine}</div>
                    {bestseller && (
                      <div className="text-xs text-[#1c1917]">
                        Popular:{" "}
                        <span className="font-medium">{bestseller.name}</span>{" "}
                        <span className="font-mono text-[#68645e] tabular-nums">
                          ({formatCurrency(bestseller.price)})
                        </span>
                      </div>
                    )}
                    {existingBatch && (
                      <div className="text-xs font-medium text-[#15803d] tabular-nums">
                        Batch {existingBatch.code} already open ·{" "}
                        {existingBatch.orders.length} orders · ₹
                        {getFeeForCount(existingBatch.orders.length + 1)} fee if you join
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-5 pb-5 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => onStartNewBatch(rest, windowSecs)}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#1c1917] hover:bg-[#fc8019] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Open {windowSecs / 60}m Wave at {selectedHostel.shortName}
                  </button>
                  {existingBatch && (
                    <button
                      type="button"
                      onClick={() => onJoinBatch(existingBatch)}
                      className="w-full py-2 px-4 rounded-xl bg-[#fff4ea] hover:bg-[#fc8019] text-[#fc8019] hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Join existing Batch {existingBatch.code} instead
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
