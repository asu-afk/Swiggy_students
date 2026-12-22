import { useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import type {
  AiOpsResponse,
  Batch,
  BatchStatus,
  Hostel,
  Restaurant,
  SoloOrder,
} from "../types.ts";
import {
  computeCampusMetrics,
  formatCountdown,
  formatCurrency,
  getFeeForCount,
  getStatusLabel,
} from "../utils/batchMath.ts";
import { CampusClusterMap } from "./CampusClusterMap.tsx";

interface OpsViewProps {
  hostels: Hostel[];
  restaurants: Restaurant[];
  batches: Batch[];
  soloOrders: SoloOrder[];
  onMergeSoloIntoBatch: (soloId: string, targetBatchId: string) => void;
  onAdvanceBatchStatus: (batchId: string, nextStatus: BatchStatus) => void;
}

export function OpsView({
  hostels,
  restaurants,
  batches,
  soloOrders,
  onMergeSoloIntoBatch,
  onAdvanceBatchStatus,
}: OpsViewProps) {
  const [selectedHostelId, setSelectedHostelId] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiOpsResponse | null>(null);

  const restaurantMap = new Map(restaurants.map((r) => [r.id, r]));
  const hostelMap = new Map(hostels.map((h) => [h.id, h]));

  const metrics = computeCampusMetrics(batches, soloOrders, hostels);

  const visibleBatches = batches.filter(
    (b) => !selectedHostelId || b.hostelId === selectedHostelId || b.mergedHostelIds.includes(selectedHostelId)
  );
  const visibleSolos = soloOrders.filter(
    (s) => !selectedHostelId || s.hostelId === selectedHostelId
  );

  const openBatches = batches.filter((b) => b.status === "collecting");

  async function runAiAdvisor() {
    setAiLoading(true);
    setAiError(null);
    try {
      const response = await fetch("/api/ai/optimize-ops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hostels: hostels.map((h) => ({
            id: h.id,
            name: h.name,
            clusterZone: h.clusterZone,
          })),
          batches: openBatches.map((b) => ({
            batchId: b.id,
            restaurantId: b.restaurantId,
            restaurantName: restaurantMap.get(b.restaurantId)?.name ?? "",
            hostelId: b.hostelId,
            hostelName: hostelMap.get(b.hostelId)?.name ?? "",
            clusterZone: hostelMap.get(b.hostelId)?.clusterZone ?? "",
            orderCount: b.orders.length,
            secondsLeft: b.secondsLeft,
          })),
          soloOrders: soloOrders.map((s) => ({
            soloId: s.id,
            studentName: s.studentName,
            restaurantId: s.restaurantId,
            restaurantName: restaurantMap.get(s.restaurantId)?.name ?? "",
            hostelId: s.hostelId,
            hostelName: hostelMap.get(s.hostelId)?.name ?? "",
            clusterZone: hostelMap.get(s.hostelId)?.clusterZone ?? "",
            subtotal: s.subtotal,
          })),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || "Unable to run AI merge advisor.");
      }
      setAiResult(data as AiOpsResponse);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : "Failed to load AI merge proposals."
      );
      setAiResult(null);
    } finally {
      setAiLoading(false);
    }
  }

  function handleApplySuggestion(soloId: string, targetBatchId: string) {
    onMergeSoloIntoBatch(soloId, targetBatchId);
    setAiResult((prev) =>
      prev
        ? {
            ...prev,
            suggestions: prev.suggestions.filter((s) => s.soloId !== soloId),
          }
        : null
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="space-y-2">
        <div className="text-xs font-medium text-[#68645e]">
          Swiggy Campus Operations & Delivery Efficiency
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#1c1917] balance-text">
          Turn overlapping hostel demand into high-density delivery waves.
        </h1>
      </div>

      {/* Three-Sided Efficiency KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6 py-5 border-y border-[#e7e5e0]">
        <div>
          <div className="font-mono text-2xl font-semibold text-[#1c1917] tabular-nums">
            {metrics.activeBatchesCount}
          </div>
          <div className="text-xs text-[#68645e] mt-1">Active batches</div>
        </div>
        <div>
          <div className="font-mono text-2xl font-semibold text-[#fc8019] tabular-nums">
            {metrics.tripsEliminated}
          </div>
          <div className="text-xs text-[#68645e] mt-1">Rider trips eliminated</div>
        </div>
        <div>
          <div className="font-mono text-2xl font-semibold text-[#1c1917] tabular-nums">
            {metrics.distanceSavedKm.toFixed(1)} km
          </div>
          <div className="text-xs text-[#68645e] mt-1">Campus distance saved</div>
        </div>
        <div>
          <div className="font-mono text-2xl font-semibold text-[#15803d] tabular-nums">
            {formatCurrency(metrics.studentSavingsTotal)}
          </div>
          <div className="text-xs text-[#68645e] mt-1">Student fee savings</div>
        </div>
        <div>
          <div className="font-mono text-2xl font-semibold text-[#1c1917] tabular-nums">
            {metrics.avgBatchSize.toFixed(1)}
          </div>
          <div className="text-xs text-[#68645e] mt-1">Orders per batch</div>
        </div>
      </div>

      {/* Cluster Map + AI Merge Advisor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7">
          <CampusClusterMap
            hostels={hostels}
            restaurants={restaurants}
            batches={batches}
            soloOrders={soloOrders}
            selectedHostelId={selectedHostelId}
            onSelectHostel={setSelectedHostelId}
          />
        </div>

        <div className="lg:col-span-5 bg-white border border-[#e7e5e0] rounded-2xl p-5 flex flex-col gap-5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 font-display text-base font-bold text-[#1c1917]">
                <Sparkles className="w-4 h-4 text-[#fc8019]" />
                <span>AI Merge Advisor</span>
              </div>
              <p className="text-xs text-[#68645e]">
                Analyze unbatched solo orders against open hostel waves and merge in one click.
              </p>
            </div>
            <button
              type="button"
              disabled={aiLoading || soloOrders.length === 0 || openBatches.length === 0}
              onClick={() => void runAiAdvisor()}
              className="px-3.5 py-2 rounded-lg bg-[#fc8019] hover:bg-[#e56f0f] disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {aiLoading ? "Analyzing..." : "Suggest Merges"}
            </button>
          </div>

          {aiLoading && (
            <div className="space-y-2.5">
              <div className="h-3.5 w-2/3 rounded bg-[#f3f1ed] animate-pulse" />
              <div className="h-16 w-full rounded-lg bg-[#f3f1ed] animate-pulse" />
              <div className="h-16 w-full rounded-lg bg-[#f3f1ed] animate-pulse" />
            </div>
          )}

          {aiError && !aiLoading && (
            <div className="p-3 rounded-lg bg-[#fef2f2] border border-[#b91c1c]/20 text-xs text-[#b91c1c]">
              {aiError}
            </div>
          )}

          {aiResult && !aiLoading && aiResult.suggestions.length > 0 && (
            <div className="space-y-3 pb-4 border-b border-[#e7e5e0]">
              <div className="text-xs font-medium text-[#1c1917]">
                {aiResult.headline}
              </div>
              <div className="space-y-2.5">
                {aiResult.suggestions.map((sug) => {
                  const solo = soloOrders.find((s) => s.id === sug.soloId);
                  const target = batches.find((b) => b.id === sug.targetBatchId);
                  if (!solo || !target) return null;
                  const targetHostel = hostelMap.get(target.hostelId);
                  return (
                    <div
                      key={`${sug.soloId}-${sug.targetBatchId}`}
                      className="p-3 rounded-xl bg-[#fff4ea] border border-[#fc8019]/25 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-semibold text-[#1c1917]">
                          {solo.studentName} ({hostelMap.get(solo.hostelId)?.shortName}){" "}
                          <ArrowRight className="w-3 h-3 inline mx-0.5 text-[#fc8019]" />{" "}
                          Batch {target.code} ({targetHostel?.shortName})
                        </div>
                        <span className="font-mono text-[11px] font-medium text-[#15803d] tabular-nums shrink-0">
                          -{sug.estimatedDistanceSavedKm.toFixed(1)} km
                        </span>
                      </div>
                      <p className="text-xs text-[#68645e] leading-snug">
                        {sug.rationale}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          handleApplySuggestion(sug.soloId, sug.targetBatchId)
                        }
                        className="px-3 py-1.5 rounded-md bg-[#fc8019] hover:bg-[#e56f0f] text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Apply Merge
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Unbatched Solo Queue */}
          <div className="space-y-3 flex-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#1c1917]">
                Unbatched solo orders ({visibleSolos.length})
              </span>
              {selectedHostelId && (
                <span className="text-[#68645e]">
                  {hostelMap.get(selectedHostelId)?.shortName}
                </span>
              )}
            </div>

            {visibleSolos.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#faf9f7] border border-[#e7e5e0] text-xs text-[#15803d] font-medium">
                Every student order in this view is currently consolidated into a batch.
              </div>
            ) : (
              <ul className="divide-y divide-[#e7e5e0]">
                {visibleSolos.map((solo) => {
                  const rest = restaurantMap.get(solo.restaurantId);
                  const hostel = hostelMap.get(solo.hostelId);
                  const bestTarget =
                    openBatches.find(
                      (b) =>
                        b.restaurantId === solo.restaurantId &&
                        b.hostelId === solo.hostelId
                    ) ||
                    openBatches.find((b) => b.restaurantId === solo.restaurantId) ||
                    openBatches.find((b) => b.hostelId === solo.hostelId) ||
                    openBatches[0];

                  return (
                    <li
                      key={solo.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#1c1917] truncate">
                          {solo.studentName} · {hostel?.shortName}
                        </div>
                        <div className="text-[11px] text-[#68645e] truncate tabular-nums">
                          {rest?.name} · {formatCurrency(solo.subtotal)} · waiting{" "}
                          {solo.waitingMins}m
                        </div>
                      </div>
                      {bestTarget && (
                        <button
                          type="button"
                          onClick={() =>
                            onMergeSoloIntoBatch(solo.id, bestTarget.id)
                          }
                          className="px-2.5 py-1.5 rounded-md bg-[#f3f1ed] hover:bg-[#1c1917] text-[#1c1917] hover:text-white text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                        >
                          Merge → {bestTarget.code}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* High-Density Live Batch Table */}
      <div className="bg-white border border-[#e7e5e0] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#e7e5e0] flex items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold text-[#1c1917]">
            Live Campus Batches
          </h2>
          <span className="text-xs text-[#68645e] tabular-nums">
            Showing {visibleBatches.length} of {batches.length} batches
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#e7e5e0] bg-[#faf9f7] text-left text-xs font-medium text-[#68645e]">
                <th className="py-2.5 px-5">Batch</th>
                <th className="py-2.5 px-4">Restaurant</th>
                <th className="py-2.5 px-4">Hostel Drop</th>
                <th className="py-2.5 px-4 text-right">Orders</th>
                <th className="py-2.5 px-4 text-right">Fee / Student</th>
                <th className="py-2.5 px-4 text-right">Cutoff</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f3f1ed]">
              {visibleBatches.map((batch) => {
                const rest = restaurantMap.get(batch.restaurantId);
                const hostel = hostelMap.get(batch.hostelId);
                const fee = getFeeForCount(batch.orders.length);

                return (
                  <tr key={batch.id} className="hover:bg-[#faf9f7] transition-colors">
                    <td className="py-3 px-5 font-mono text-xs font-semibold text-[#1c1917] tabular-nums">
                      {batch.code}
                    </td>
                    <td className="py-3 px-4 text-[#1c1917] whitespace-nowrap">
                      {rest?.name}
                    </td>
                    <td className="py-3 px-4 text-[#68645e] whitespace-nowrap">
                      {hostel?.shortName}
                      {batch.mergedHostelIds.length > 0
                        ? ` + ${batch.mergedHostelIds
                            .map((id) => hostelMap.get(id)?.shortName)
                            .filter(Boolean)
                            .join(", ")}`
                        : ""}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#1c1917]">
                      {batch.orders.length}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#1c1917]">
                      {fee === 0 ? (
                        <span className="text-[#15803d] font-semibold">₹0</span>
                      ) : (
                        `₹${fee}`
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#68645e]">
                      {batch.status === "collecting"
                        ? formatCountdown(batch.secondsLeft)
                        : "Locked"}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs font-medium text-[#1c1917]">
                      {getStatusLabel(batch.status)}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      {batch.status === "collecting" && (
                        <button
                          type="button"
                          onClick={() =>
                            onAdvanceBatchStatus(batch.id, "preparing")
                          }
                          className="text-xs font-semibold text-[#fc8019] hover:text-[#e56f0f] cursor-pointer"
                        >
                          Dispatch to kitchen
                        </button>
                      )}
                      {batch.status === "preparing" && (
                        <button
                          type="button"
                          onClick={() =>
                            onAdvanceBatchStatus(batch.id, "dispatched")
                          }
                          className="text-xs font-semibold text-[#fc8019] hover:text-[#e56f0f] cursor-pointer"
                        >
                          Send rider
                        </button>
                      )}
                      {batch.status === "dispatched" && (
                        <button
                          type="button"
                          onClick={() =>
                            onAdvanceBatchStatus(batch.id, "delivered")
                          }
                          className="text-xs font-semibold text-[#15803d] cursor-pointer"
                        >
                          Mark delivered
                        </button>
                      )}
                      {batch.status === "delivered" && (
                        <span className="text-xs text-[#68645e]">Done</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
