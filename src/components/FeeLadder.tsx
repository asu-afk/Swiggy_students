import {
  FEE_TIERS,
  SOLO_DELIVERY_FEE,
  getFeeForCount,
  getNextTierInfo,
  getTierProgressPercent,
} from "../utils/batchMath.ts";

interface FeeLadderProps {
  orderCount: number;
  compact?: boolean;
  previewCount?: number;
}

export function FeeLadder({
  orderCount,
  compact = false,
  previewCount,
}: FeeLadderProps) {
  const effectiveCount = previewCount ?? orderCount;
  const currentFee = getFeeForCount(effectiveCount);
  const saved = SOLO_DELIVERY_FEE - currentFee;
  const nextTier = getNextTierInfo(effectiveCount);
  const progress = getTierProgressPercent(effectiveCount);

  return (
    <div className={compact ? "space-y-1.5" : "space-y-2.5"}>
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="font-medium text-[#1c1917] tabular-nums">
          {currentFee === 0 ? (
            <span className="text-[#15803d] font-semibold">₹0 Free delivery unlocked</span>
          ) : (
            <>
              <span>Delivery ₹{currentFee}</span>
              <span className="text-[#68645e] font-normal">
                {" "}
                · Save ₹{saved} vs ₹45 solo
              </span>
            </>
          )}
        </span>
        {nextTier ? (
          <span className="text-[#68645e] tabular-nums shrink-0">
            +{nextTier.ordersNeeded} to {nextTier.label}
          </span>
        ) : (
          <span className="text-[#15803d] font-medium shrink-0">Max tier</span>
        )}
      </div>

      <div className="relative h-1.5 w-full rounded-full bg-[#f3f1ed] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-200 ${
            currentFee === 0 ? "bg-[#15803d]" : "bg-[#fc8019]"
          }`}
          style={{ width: `${progress}%` }}
        />
      </div>

      {!compact && (
        <div className="grid grid-cols-4 gap-1 pt-0.5 text-[11px] tabular-nums">
          {FEE_TIERS.map((tier) => {
            const reached = effectiveCount >= tier.minOrders;
            const isCurrent =
              effectiveCount >= tier.minOrders &&
              (tier.maxOrders === null || effectiveCount <= tier.maxOrders);
            return (
              <div
                key={tier.label}
                className={`${
                  isCurrent
                    ? tier.fee === 0
                      ? "text-[#15803d] font-semibold"
                      : "text-[#fc8019] font-semibold"
                    : reached
                    ? "text-[#1c1917]"
                    : "text-[#68645e]/80"
                }`}
              >
                <div>₹{tier.fee}</div>
                <div className="truncate">{tier.label}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
