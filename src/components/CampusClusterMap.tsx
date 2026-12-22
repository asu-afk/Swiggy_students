import { useState } from "react";
import type { Batch, Hostel, Restaurant, SoloOrder } from "../types.ts";

interface CampusClusterMapProps {
  hostels: Hostel[];
  restaurants: Restaurant[];
  batches: Batch[];
  soloOrders: SoloOrder[];
  selectedHostelId: string | null;
  onSelectHostel: (hostelId: string | null) => void;
}

type RouteOverlay = "batched" | "fragmented";

export function CampusClusterMap({
  hostels,
  restaurants,
  batches,
  soloOrders,
  selectedHostelId,
  onSelectHostel,
}: CampusClusterMapProps) {
  const [overlay, setOverlay] = useState<RouteOverlay>("batched");
  const restaurantMap = new Map(restaurants.map((r) => [r.id, r]));
  const hostelMap = new Map(hostels.map((h) => [h.id, h]));

  const corridorOrigin = { x: 86, y: 215 };

  const activeBatches = batches.filter((b) => b.status !== "delivered");

  function buildArcPath(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    curveOffset = 0
  ) {
    const midX = (x1 + x2) / 2;
    const midY = (y1 + y2) / 2 + curveOffset;
    return `M ${x1} ${y1} Q ${midX} ${midY} ${x2} ${y2}`;
  }

  return (
    <div className="bg-white border border-[#e7e5e0] rounded-2xl p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-[#1c1917]">
            Campus Hostel Cluster Map
          </h2>
          <p className="text-xs text-[#68645e]">
            Click any hostel node to inspect its open batches and solo orders.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#f3f1ed]">
          <button
            type="button"
            onClick={() => setOverlay("batched")}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              overlay === "batched"
                ? "bg-white text-[#1c1917] shadow-xs"
                : "text-[#68645e] hover:text-[#1c1917]"
            }`}
          >
            Consolidated
          </button>
          <button
            type="button"
            onClick={() => setOverlay("fragmented")}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              overlay === "fragmented"
                ? "bg-white text-[#1c1917] shadow-xs"
                : "text-[#68645e] hover:text-[#1c1917]"
            }`}
          >
            Unbatched Trips
          </button>
        </div>
      </div>

      <div className="relative rounded-xl border border-[#e7e5e0] bg-[#faf9f7] overflow-hidden">
        <svg
          viewBox="0 0 660 400"
          className="w-full h-auto block"
          role="img"
          aria-label="Interactive college campus hostel cluster map showing restaurant corridor and delivery batch routes"
        >
          {/* Campus Cluster Zones */}
          <ellipse
            cx="330"
            cy="108"
            rx="165"
            ry="68"
            fill="#f3f1ed"
            opacity="0.7"
          />
          <text
            x="330"
            y="58"
            textAnchor="middle"
            fill="#68645e"
            fontSize="11"
            fontWeight="500"
          >
            North Quad
          </text>

          <ellipse
            cx="428"
            cy="325"
            rx="160"
            ry="58"
            fill="#f3f1ed"
            opacity="0.7"
          />
          <text
            x="428"
            y="368"
            textAnchor="middle"
            fill="#68645e"
            fontSize="11"
            fontWeight="500"
          >
            South Ring
          </text>

          {/* Subtle Campus Roads */}
          <path
            d="M 86 215 L 565 175 M 245 120 L 410 96 L 565 175 L 520 312 L 335 338 L 165 255 Z"
            fill="none"
            stroke="#e7e5e0"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />

          {/* Food Corridor Hub */}
          <rect
            x="24"
            y="148"
            width="86"
            height="134"
            rx="14"
            fill="#1c1917"
          />
          <text
            x="67"
            y="204"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="11"
            fontWeight="700"
          >
            Food
          </text>
          <text
            x="67"
            y="219"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="11"
            fontWeight="700"
          >
            Corridor
          </text>
          <text
            x="67"
            y="237"
            textAnchor="middle"
            fill="#d4d0c8"
            fontSize="10"
          >
            {restaurants.length} kitchens
          </text>

          {/* Route Overlay */}
          {overlay === "batched" ? (
            <g>
              {activeBatches.map((batch, idx) => {
                const hostel = hostelMap.get(batch.hostelId);
                if (!hostel) return null;
                const isSelected =
                  selectedHostelId === null || selectedHostelId === hostel.id;
                const strokeColor =
                  batch.status === "dispatched"
                    ? "#15803d"
                    : batch.status === "preparing"
                    ? "#fc8019"
                    : "#fc8019";
                const curve = (idx % 2 === 0 ? -24 : 24) + (idx - 2) * 8;
                return (
                  <g key={batch.id} opacity={isSelected ? 1 : 0.2}>
                    <path
                      d={buildArcPath(
                        corridorOrigin.x + 24,
                        corridorOrigin.y,
                        hostel.x,
                        hostel.y,
                        curve
                      )}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={Math.min(5, 1.8 + batch.orders.length * 0.45)}
                      strokeLinecap="round"
                      strokeDasharray={batch.status === "collecting" ? "6 6" : undefined}
                      className={
                        batch.status === "dispatched" || batch.status === "collecting"
                          ? "animate-route-dash"
                          : undefined
                      }
                    />
                  </g>
                );
              })}

              {/* Solo unbatched thin lines */}
              {soloOrders.map((solo) => {
                const hostel = hostelMap.get(solo.hostelId);
                if (!hostel) return null;
                const isSelected =
                  selectedHostelId === null || selectedHostelId === hostel.id;
                return (
                  <path
                    key={solo.id}
                    d={buildArcPath(
                      corridorOrigin.x + 24,
                      corridorOrigin.y,
                      hostel.x,
                      hostel.y,
                      36
                    )}
                    fill="none"
                    stroke="#b91c1c"
                    strokeWidth="1.25"
                    strokeDasharray="2 5"
                    opacity={isSelected ? 0.6 : 0.15}
                  />
                );
              })}
            </g>
          ) : (
            <g>
              {/* Fragmented individual baseline trips */}
              {activeBatches.flatMap((batch) =>
                batch.orders.map((ord, ordIdx) => {
                  const hostel = hostelMap.get(batch.hostelId);
                  if (!hostel) return null;
                  const isSelected =
                    selectedHostelId === null || selectedHostelId === hostel.id;
                  const jitter = (ordIdx - batch.orders.length / 2) * 20;
                  return (
                    <path
                      key={ord.id}
                      d={buildArcPath(
                        corridorOrigin.x + 24,
                        corridorOrigin.y + (ordIdx % 3 - 1) * 18,
                        hostel.x,
                        hostel.y,
                        jitter
                      )}
                      fill="none"
                      stroke="#b91c1c"
                      strokeWidth="1.35"
                      strokeDasharray="4 4"
                      opacity={isSelected ? 0.55 : 0.12}
                    />
                  );
                })
              )}
              {soloOrders.map((solo, sIdx) => {
                const hostel = hostelMap.get(solo.hostelId);
                if (!hostel) return null;
                const isSelected =
                  selectedHostelId === null || selectedHostelId === hostel.id;
                return (
                  <path
                    key={solo.id}
                    d={buildArcPath(
                      corridorOrigin.x + 24,
                      corridorOrigin.y + 10,
                      hostel.x,
                      hostel.y,
                      (sIdx - 1) * 28
                    )}
                    fill="none"
                    stroke="#b91c1c"
                    strokeWidth="1.5"
                    opacity={isSelected ? 0.7 : 0.15}
                  />
                );
              })}
            </g>
          )}

          {/* Hostel Cluster Nodes */}
          {hostels.map((hostel) => {
            const hostelBatches = activeBatches.filter(
              (b) =>
                b.hostelId === hostel.id || b.mergedHostelIds.includes(hostel.id)
            );
            const hostelOrderCount = hostelBatches.reduce(
              (sum, b) => sum + b.orders.length,
              0
            );
            const hostelSoloCount = soloOrders.filter(
              (s) => s.hostelId === hostel.id
            ).length;
            const totalDemand = hostelOrderCount + hostelSoloCount;
            const radius = Math.min(34, 20 + totalDemand * 1.4);
            const isSelected = selectedHostelId === hostel.id;

            const nearestRest = hostelBatches[0]
              ? restaurantMap.get(hostelBatches[0].restaurantId)?.name
              : undefined;

            return (
              <g
                key={hostel.id}
                onClick={() =>
                  onSelectHostel(isSelected ? null : hostel.id)
                }
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`${hostel.name}: ${hostelBatches.length} active batches, ${hostelSoloCount} solo orders`}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectHostel(isSelected ? null : hostel.id);
                  }
                }}
              >
                {/* Demand Halo */}
                <circle
                  cx={hostel.x}
                  cy={hostel.y}
                  r={radius + 10}
                  fill={isSelected ? "#fc8019" : totalDemand > 4 ? "#fc8019" : "#d4d0c8"}
                  opacity={isSelected ? 0.18 : 0.1}
                />
                {/* Main Node */}
                <circle
                  cx={hostel.x}
                  cy={hostel.y}
                  r={radius}
                  fill={isSelected ? "#fc8019" : "#ffffff"}
                  stroke={isSelected ? "#e56f0f" : hostelSoloCount > 0 ? "#b91c1c" : "#1c1917"}
                  strokeWidth={isSelected ? 2.5 : 1.75}
                />
                {/* Demand Number */}
                <text
                  x={hostel.x}
                  y={hostel.y + 4}
                  textAnchor="middle"
                  fill={isSelected ? "#ffffff" : "#1c1917"}
                  fontSize="13"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {totalDemand}
                </text>
                {/* Hostel Label */}
                <text
                  x={hostel.x}
                  y={hostel.y + radius + 16}
                  textAnchor="middle"
                  fill="#1c1917"
                  fontSize="11"
                  fontWeight="600"
                >
                  {hostel.shortName}
                </text>
                <text
                  x={hostel.x}
                  y={hostel.y + radius + 29}
                  textAnchor="middle"
                  fill="#68645e"
                  fontSize="10"
                >
                  {hostelBatches.length}b · {hostelSoloCount}s
                  {nearestRest ? "" : ""}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Map Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#68645e]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-0.5 bg-[#fc8019] inline-block" />
            Active batch route
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-0.5 bg-[#15803d] inline-block" />
            Dispatched batch
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-0.5 bg-[#b91c1c] inline-block" />
            Unbatched solo trip
          </span>
        </div>
        {selectedHostelId && (
          <button
            type="button"
            onClick={() => onSelectHostel(null)}
            className="text-xs font-semibold text-[#fc8019] hover:text-[#e56f0f] cursor-pointer"
          >
            Clear hostel filter
          </button>
        )}
      </div>
    </div>
  );
}
