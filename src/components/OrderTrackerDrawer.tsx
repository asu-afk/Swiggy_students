import { Check, Clock, X } from "lucide-react";
import type { Batch, BatchStatus, Hostel, Restaurant } from "../types.ts";
import {
  formatCountdown,
  formatCurrency,
  getFeeForCount,
  SOLO_DELIVERY_FEE,
} from "../utils/batchMath.ts";
import { FeeLadder } from "./FeeLadder.tsx";

interface OrderTrackerDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  batch: Batch | null;
  restaurant: Restaurant | null;
  hostel: Hostel | null;
}

const STEPS: { status: BatchStatus; title: string; detail: string }[] = [
  {
    status: "collecting",
    title: "Collecting hostel orders",
    detail: "Neighbors can join until the countdown ends to split the fee.",
  },
  {
    status: "preparing",
    title: "Restaurant is preparing your order.",
    detail: "Restaurant prepares all dishes together in a synchronized wave.",
  },
  {
    status: "dispatched",
    title: "Out for hostel gate",
    detail: "Single rider carrying the full batch directly to your drop gate.",
  },
  {
    status: "delivered",
    title: "Delivered at gate",
    detail: "Collect your labeled bag from the drop point.",
  },
];

export function OrderTrackerDrawer({
  isOpen,
  onClose,
  batch,
  restaurant,
  hostel,
}: OrderTrackerDrawerProps) {
  if (!isOpen || !batch || !restaurant || !hostel) return null;

  const statusOrder: BatchStatus[] = [
    "collecting",
    "preparing",
    "dispatched",
    "delivered",
  ];
  const currentIdx = statusOrder.indexOf(batch.status);
  const currentFee = getFeeForCount(batch.orders.length);
  const savedPerStudent = SOLO_DELIVERY_FEE - currentFee;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Batch ${batch.code} tracker`}
    >
      <div
        className="w-full max-w-md bg-white h-full flex flex-col border-l border-[#e7e5e0] animate-drawer-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#e7e5e0] flex items-start justify-between gap-4">
          <div className="space-y-0.5">
            <div className="text-xs font-medium text-[#fc8019]">
              Live Batch Tracker · {batch.code}
            </div>
            <h2 className="font-display text-lg font-bold text-[#1c1917]">
              {restaurant.name}
            </h2>
            <div className="text-xs text-[#68645e]">
              {hostel.name} · {hostel.gateLabel}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tracker"
            className="p-2 rounded-lg text-[#68645e] hover:text-[#1c1917] hover:bg-[#f3f1ed] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Fee Summary */}
          <div className="p-4 rounded-xl bg-[#faf9f7] border border-[#e7e5e0] space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#1c1917]">
                {batch.orders.length} students in this batch
              </span>
              {batch.status === "collecting" && (
                <span className="font-mono font-semibold text-[#fc8019] tabular-nums inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {formatCountdown(batch.secondsLeft)}
                </span>
              )}
            </div>
            <FeeLadder orderCount={batch.orders.length} />
            <div className="text-xs text-[#15803d] font-medium tabular-nums">
              Every student saves {formatCurrency(savedPerStudent)} vs solo delivery.
            </div>
          </div>

          {/* Progress Steps */}
          <ol className="space-y-4">
            {STEPS.map((step, idx) => {
              const done = idx < currentIdx;
              const active = idx === currentIdx;
              return (
                <li key={step.status} className="flex items-center gap-3">
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-xs font-semibold ${
                      done
                        ? "bg-[#15803d] text-white"
                        : active
                        ? "bg-[#fc8019] text-white"
                        : "bg-[#f3f1ed] text-[#68645e]"
                    }`}
                  >
                    {done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                  </div>
                  <div
                    className={`text-sm font-semibold ${
                      active || done ? "text-[#1c1917]" : "text-[#68645e]"
                    }`}
                  >
                    {step.title}
                  </div>
                </li>
              );
            })}
          </ol>

          {/* Batch Members */}
          <div className="pt-4 border-t border-[#e7e5e0] space-y-2">
            <h3 className="text-xs font-semibold text-[#68645e]">
              Orders riding together
            </h3>
            <ul className="divide-y divide-[#f3f1ed]">
              {batch.orders.map((ord) => (
                <li
                  key={ord.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#1c1917]">
                      {ord.studentName}
                      {ord.isUserOrder ? " (You)" : ""} · {ord.roomLabel}
                    </div>
                    <div className="text-[#68645e]">
                      {ord.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
                    </div>
                  </div>
                  <span className="font-mono text-[#1c1917] tabular-nums shrink-0">
                    {formatCurrency(ord.subtotal)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
