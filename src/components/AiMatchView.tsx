import { useState } from "react";
import { ArrowLeft, Clock, Search, Sparkles, Utensils } from "lucide-react";
import type { AiMatchResponse, Batch, Hostel, Restaurant } from "../types.ts";
import {
  formatCountdown,
  getBatchEtaMinutes,
  getFeeForCount,
} from "../utils/batchMath.ts";
import { FeeLadder } from "./FeeLadder.tsx";

interface AiMatchViewProps {
  selectedHostel: Hostel;
  hostels: Hostel[];
  restaurants: Restaurant[];
  batches: Batch[];
  onSelectHostel: (hostelId: string) => void;
  onJoinBatch: (batch: Batch, prefillDishName?: string) => void;
  onBackToFeed: () => void;
}

const SAMPLE_PROMPTS = [
  "Spicy veg under ₹230",
  "Fastest hot dinner to my hostel",
  "Coffee and snack with lowest fee",
  "Biryani batch closing soon",
];

function Thumb({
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
        <Utensils className="w-5 h-5 opacity-60" />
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

export function AiMatchView({
  selectedHostel,
  hostels,
  restaurants,
  batches,
  onSelectHostel,
  onJoinBatch,
  onBackToFeed,
}: AiMatchViewProps) {
  const [aiQuery, setAiQuery] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiMatchResponse | null>(null);

  const restaurantMap = new Map(restaurants.map((r) => [r.id, r]));
  const hostelMap = new Map(hostels.map((h) => [h.id, h]));
  const openBatches = batches.filter((b) => b.status === "collecting");

  async function runAiMatch(promptText?: string) {
    const query = (promptText ?? aiQuery).trim();
    if (!query) {
      setAiError("Describe what you feel like eating or your budget first.");
      return;
    }
    setAiQuery(query);
    setAiLoading(true);
    setAiError(null);

    try {
      const payload = {
        query,
        hostelName: selectedHostel.name,
        batches: openBatches.map((b) => {
          const rest = restaurantMap.get(b.restaurantId);
          const hostel = hostelMap.get(b.hostelId);
          return {
            batchId: b.id,
            restaurantName: rest?.name ?? "Campus Kitchen",
            cuisine: rest?.cuisine ?? "",
            hostelName: hostel?.name ?? "Campus",
            sameHostel:
              b.hostelId === selectedHostel.id ||
              b.mergedHostelIds.includes(selectedHostel.id),
            orderCount: b.orders.length,
            currentFee: getFeeForCount(b.orders.length),
            nextFeeIfJoined: getFeeForCount(b.orders.length + 1),
            secondsLeft: b.secondsLeft,
            etaMinutes: getBatchEtaMinutes(b, rest),
            sampleItems:
              rest?.menu.map(
                (m) => `${m.name} (₹${m.price}, ${m.isVeg ? "Veg" : "Non-veg"})`
              ) ?? [],
          };
        }),
      };

      const response = await fetch("/api/ai/match-batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || "Could not fetch AI batch matches.");
      }
      setAiResult(data as AiMatchResponse);
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : "Unable to reach the AI batch matcher right now."
      );
      setAiResult(null);
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Top Return Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToFeed}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#68645e] hover:text-[#1c1917] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Batches
        </button>

        <label className="inline-flex items-center gap-2 text-xs text-[#68645e]">
          <span>Matching for hostel:</span>
          <select
            value={selectedHostel.id}
            onChange={(e) => onSelectHostel(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-[#e7e5e0] bg-white text-xs font-semibold text-[#1c1917] cursor-pointer"
          >
            {hostels.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name} · {h.gateLabel}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Hero Search Card */}
      <section className="header-festive-bg text-white rounded-3xl p-6 sm:p-10 relative overflow-hidden">
        <div
          className="absolute inset-0 pointer-events-none opacity-15"
          style={{
            backgroundImage: "radial-gradient(#ffffff 1.2px, transparent 1.2px)",
            backgroundSize: "34px 34px",
          }}
        />
        <div className="relative z-10 max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#f5e396]">
            <Sparkles className="w-4 h-4" />
            <span>AI Batch Match · {selectedHostel.name}</span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-[1.15] balance-text">
            Find the highest-saving open hostel batch for what you&apos;re craving.
          </h1>
          <p className="text-sm text-white/80 leading-relaxed max-w-2xl">
            Tell us your food craving, budget, veg preference, or target arrival time. Gemini scans all {openBatches.length} open KIIT waves in real time and recommends the best matches.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAiMatch();
            }}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-gray-500 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                placeholder="e.g., spicy veg dinner under ₹240 arriving soon"
                autoFocus
                className="w-full pl-11 pr-4 py-3.5 text-sm rounded-xl bg-white text-[#1c1917] placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-[#fc8019]"
              />
            </div>
            <button
              type="submit"
              disabled={aiLoading}
              className="px-6 py-3.5 rounded-xl bg-[#fc8019] hover:bg-[#e56f0f] disabled:opacity-60 text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {aiLoading ? "Matching..." : "Find Best Batch"}
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            {SAMPLE_PROMPTS.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => void runAiMatch(sample)}
                className="text-xs text-white/90 hover:text-white bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* AI Results Section */}
      {aiLoading && (
        <section className="space-y-4" aria-live="polite">
          <div className="h-5 w-72 rounded bg-[#e7e5e0] animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((k) => (
              <div
                key={k}
                className="h-56 rounded-2xl bg-white border border-[#e7e5e0] p-5 space-y-3"
              >
                <div className="h-4 w-2/3 rounded bg-[#f3f1ed] animate-pulse" />
                <div className="h-12 w-full rounded bg-[#f3f1ed] animate-pulse" />
                <div className="h-8 w-full rounded bg-[#f3f1ed] animate-pulse" />
              </div>
            ))}
          </div>
        </section>
      )}

      {aiError && !aiLoading && (
        <div className="p-4 rounded-xl bg-[#fef2f2] border border-[#b91c1c]/20 text-sm text-[#b91c1c]">
          {aiError}
        </div>
      )}

      {aiResult && !aiLoading && (
        <section className="space-y-4">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-[#1c1917]">
              Recommended Matches
            </h2>
            <p className="text-sm text-[#68645e]">{aiResult.summary}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {aiResult.recommendations.map((rec) => {
              const batch = batches.find((b) => b.id === rec.batchId);
              if (!batch) return null;
              const rest = restaurantMap.get(batch.restaurantId);
              const hostel = hostelMap.get(batch.hostelId);
              if (!rest || !hostel) return null;
              const nextFee = getFeeForCount(batch.orders.length + 1);

              return (
                <article
                  key={rec.batchId}
                  className="bg-white border border-[#e7e5e0] rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="h-36 w-full overflow-hidden bg-[#f3f1ed] relative">
                      <Thumb
                        src={rest.imageUrl}
                        alt={rest.name}
                        fallbackHue={rest.fallbackHue}
                      />
                      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 to-transparent" />
                      <div className="absolute bottom-2.5 inset-x-4 flex items-center justify-between text-white">
                        <span className="font-display text-sm font-bold truncate">
                          {rest.name}
                        </span>
                        <span className="font-mono text-xs tabular-nums inline-flex items-center gap-1 shrink-0">
                          <Clock className="w-3 h-3" />
                          {formatCountdown(batch.secondsLeft)}
                        </span>
                      </div>
                    </div>

                    <div className="p-5 space-y-4">
                      <div className="space-y-1">
                        <div className="text-xs text-[#68645e] tabular-nums">
                          Batch {batch.code} · {hostel.shortName} ·{" "}
                          {batch.orders.length} orders
                        </div>
                        <p className="text-sm font-medium text-[#1c1917] leading-snug">
                          {rec.reason}
                        </p>
                        <div className="text-xs text-[#68645e]">
                          {rec.tradeoff} · Suggested: {rec.suggestedDish}
                        </div>
                      </div>

                      <FeeLadder
                        orderCount={batch.orders.length}
                        previewCount={batch.orders.length + 1}
                        compact
                      />
                    </div>
                  </div>

                  <div className="px-5 pb-5">
                    <button
                      type="button"
                      onClick={() => onJoinBatch(batch, rec.suggestedDish)}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#fc8019] hover:bg-[#e56f0f] text-white text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <span>Join Batch {batch.code}</span>
                      <span className="font-mono text-xs tabular-nums">
                        {nextFee === 0 ? "₹0 fee" : `₹${nextFee} fee`}
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Open Campus Batches Reference List */}
      <section className="space-y-4 pt-4 border-t border-[#e7e5e0]">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-lg font-bold text-[#1c1917]">
            Live batches being scanned ({openBatches.length})
          </h2>
          <span className="text-xs text-[#68645e]">
            Updated every second
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {openBatches.map((batch) => {
            const rest = restaurantMap.get(batch.restaurantId);
            const hostel = hostelMap.get(batch.hostelId);
            if (!rest || !hostel) return null;
            const feeIfJoin = getFeeForCount(batch.orders.length + 1);

            return (
              <div
                key={batch.id}
                className="bg-white border border-[#e7e5e0] rounded-xl p-4 flex items-center gap-3.5"
              >
                <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#f3f1ed] shrink-0">
                  <Thumb
                    src={rest.imageUrl}
                    alt={rest.name}
                    fallbackHue={rest.fallbackHue}
                  />
                </div>
                <div className="flex-1 min-w-0 space-y-0.5">
                  <div className="text-sm font-bold text-[#1c1917] truncate">
                    {rest.name}
                  </div>
                  <div className="text-xs text-[#68645e] truncate tabular-nums">
                    {batch.code} · {hostel.shortName} · {batch.orders.length} orders ·{" "}
                    {formatCountdown(batch.secondsLeft)}
                  </div>
                  <div className="text-xs font-semibold text-[#fc8019] tabular-nums">
                    {feeIfJoin === 0 ? "₹0 Free delivery" : `₹${feeIfJoin} fee if joined`}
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
    </div>
  );
}
