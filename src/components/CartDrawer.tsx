import { useEffect, useState } from "react";
import { Clock, Minus, Plus, X } from "lucide-react";
import type { Batch, CartState, Hostel, MenuItem, Restaurant } from "../types.ts";
import {
  formatCountdown,
  formatCurrency,
  getFeeForCount,
  SOLO_DELIVERY_FEE,
} from "../utils/batchMath.ts";
import { FeeLadder } from "./FeeLadder.tsx";

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartState;
  restaurant: Restaurant | null;
  targetBatch: Batch | null;
  hostels: Hostel[];
  selectedHostel: Hostel;
  onUpdateQty: (item: MenuItem, delta: number) => void;
  onChangeNewBatchHostel: (hostelId: string) => void;
  onChangeNewBatchWindow: (seconds: number) => void;
  onConfirmOrder: (studentName: string, roomLabel: string) => void;
}

export function CartDrawer({
  isOpen,
  onClose,
  cart,
  restaurant,
  targetBatch,
  hostels,
  selectedHostel,
  onUpdateQty,
  onChangeNewBatchHostel,
  onChangeNewBatchWindow,
  onConfirmOrder,
}: CartDrawerProps) {
  const blockCode = selectedHostel.shortName.split(" ").pop() ?? selectedHostel.shortName;
  const [studentName, setStudentName] = useState("Rohan K.");
  const [roomLabel, setRoomLabel] = useState(`${blockCode}-204`);

  useEffect(() => {
    setRoomLabel(`${blockCode}-204`);
  }, [selectedHostel.id, blockCode]);

  if (!isOpen || !restaurant) return null;

  const isJoinMode = cart.mode === "join" && targetBatch !== null;
  const currentOrders = isJoinMode ? targetBatch.orders.length : 0;
  const subtotal = cart.items.reduce(
    (sum, ci) => sum + ci.menuItem.price * ci.quantity,
    0
  );
  const totalCount = cart.items.reduce((sum, ci) => sum + ci.quantity, 0);
  const projectedOrderCount = currentOrders + (totalCount > 0 ? 1 : 0);
  const deliveryFee = getFeeForCount(Math.max(1, projectedOrderCount));
  const instantSaving = SOLO_DELIVERY_FEE - deliveryFee;
  const grandTotal = subtotal + deliveryFee;

  const targetHostel = isJoinMode
    ? hostels.find((h) => h.id === targetBatch.hostelId) ?? selectedHostel
    : hostels.find((h) => h.id === cart.newBatchHostelId) ?? selectedHostel;

  const getQty = (menuItemId: string) =>
    cart.items.find((ci) => ci.menuItem.id === menuItemId)?.quantity ?? 0;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isJoinMode ? `Join Batch ${targetBatch.code}` : `Start Batch at ${restaurant.name}`}
    >
      <div
        className="w-full max-w-md bg-white h-full flex flex-col border-l border-[#e7e5e0] animate-drawer-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#e7e5e0] flex items-start justify-between gap-4">
          <div className="space-y-0.5 min-w-0">
            <div className="text-xs font-medium text-[#fc8019]">
              {isJoinMode
                ? `Joining Batch ${targetBatch.code} · ${targetHostel.shortName}`
                : `Starting New Batch · ${targetHostel.shortName}`}
            </div>
            <h2 className="font-display text-lg font-bold text-[#1c1917] truncate">
              {restaurant.name}
            </h2>
            <div className="text-xs text-[#68645e] tabular-nums inline-flex items-center gap-2">
              <span>{restaurant.avgPrepMins} min prep</span>
              <span>·</span>
              {isJoinMode ? (
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  Closes in {formatCountdown(targetBatch.secondsLeft)}
                </span>
              ) : (
                <span>{Math.round(cart.newBatchWindowSecs / 60)} min join window</span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart drawer"
            className="p-2 rounded-lg text-[#68645e] hover:text-[#1c1917] hover:bg-[#f3f1ed] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Dynamic Fee Ladder */}
          <div className="p-4 rounded-xl bg-[#faf9f7] border border-[#e7e5e0]">
            <FeeLadder
              orderCount={currentOrders}
              previewCount={totalCount > 0 ? currentOrders + 1 : currentOrders}
            />
            {isJoinMode && totalCount > 0 && (
              <p className="text-xs text-[#15803d] mt-2.5">
                Adding your order unlocks{" "}
                <strong>{deliveryFee === 0 ? "Free delivery" : `₹${deliveryFee} delivery`}</strong>{" "}
                for all {currentOrders + 1} students in this batch.
              </p>
            )}
          </div>

          {/* New Batch Options */}
          {!isJoinMode && (
            <div className="grid grid-cols-2 gap-3 pb-4 border-b border-[#e7e5e0]">
              <label className="space-y-1 text-xs">
                <span className="font-medium text-[#68645e]">Drop hostel</span>
                <select
                  value={cart.newBatchHostelId}
                  onChange={(e) => onChangeNewBatchHostel(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#e7e5e0] bg-white text-sm text-[#1c1917]"
                >
                  {hostels.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.shortName} Hostel
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-1 text-xs">
                <span className="font-medium text-[#68645e]">Peer join window</span>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#f3f1ed]">
                  {[600, 1200].map((secs) => (
                    <button
                      key={secs}
                      type="button"
                      onClick={() => onChangeNewBatchWindow(secs)}
                      className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        cart.newBatchWindowSecs === secs
                          ? "bg-white text-[#1c1917] shadow-xs"
                          : "text-[#68645e]"
                      }`}
                    >
                      {secs / 60} min
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Menu Items */}
          <div className="space-y-1">
            <h3 className="text-xs font-semibold text-[#68645e] pb-2">
              Add dishes from {restaurant.name}
            </h3>
            <ul className="divide-y divide-[#e7e5e0]">
              {restaurant.menu.map((item) => {
                const qty = getQty(item.id);
                return (
                  <li
                    key={item.id}
                    className="py-3.5 flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2.5 h-2.5 rounded-[2px] border flex items-center justify-center shrink-0 ${
                            item.isVeg ? "border-[#15803d]" : "border-[#b91c1c]"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              item.isVeg ? "bg-[#15803d]" : "bg-[#b91c1c]"
                            }`}
                          />
                        </span>
                        <span className="text-sm font-semibold text-[#1c1917] leading-snug">
                          {item.name}
                        </span>
                      </div>
                      <div className="font-mono text-xs font-medium text-[#1c1917] tabular-nums">
                        {formatCurrency(item.price)}
                      </div>
                      <p className="text-xs text-[#68645e] leading-snug">
                        {item.description}
                      </p>
                    </div>

                    <div className="shrink-0 pt-1">
                      {qty === 0 ? (
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item, 1)}
                          className="px-3.5 py-1.5 rounded-lg border border-[#e7e5e0] hover:border-[#fc8019] text-[#fc8019] text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Add
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-2 px-1.5 py-1 rounded-lg bg-[#fc8019] text-white">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item, -1)}
                            aria-label={`Remove one ${item.name}`}
                            className="p-1 hover:bg-black/10 rounded cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="font-mono text-xs font-semibold w-4 text-center tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item, 1)}
                            aria-label={`Add one ${item.name}`}
                            className="p-1 hover:bg-black/10 rounded cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Student Info */}
          <div className="grid grid-cols-2 gap-3 pt-4 border-t border-[#e7e5e0]">
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#68645e]">Your name</span>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#e7e5e0] text-sm text-[#1c1917] focus:border-[#fc8019] focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#68645e]">Room number</span>
              <input
                type="text"
                value={roomLabel}
                onChange={(e) => setRoomLabel(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#e7e5e0] text-sm text-[#1c1917] focus:border-[#fc8019] focus:outline-none"
              />
            </label>
          </div>
        </div>

        {/* Sticky Checkout Footer */}
        <div className="px-6 py-4 border-t border-[#e7e5e0] bg-[#faf9f7] space-y-3">
          <div className="space-y-1.5 text-xs tabular-nums">
            <div className="flex items-center justify-between text-[#68645e]">
              <span>Item subtotal ({totalCount} items)</span>
              <span className="font-mono text-[#1c1917]">{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex items-center justify-between text-[#68645e]">
              <span>Batch delivery fee</span>
              <span className="font-mono inline-flex items-center gap-2">
                {instantSaving > 0 && (
                  <span className="line-through text-[#68645e]/70">₹{SOLO_DELIVERY_FEE}</span>
                )}
                <span className={deliveryFee === 0 ? "text-[#15803d] font-semibold" : "text-[#1c1917]"}>
                  {deliveryFee === 0 ? "FREE" : formatCurrency(deliveryFee)}
                </span>
              </span>
            </div>
            <div className="flex items-center justify-between text-sm font-bold text-[#1c1917] pt-1.5 border-t border-[#e7e5e0]">
              <span>Total payable</span>
              <span className="font-mono">{formatCurrency(totalCount > 0 ? grandTotal : 0)}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={totalCount === 0}
            onClick={() =>
              onConfirmOrder(
                studentName.trim() || "You",
                roomLabel.trim() || `${targetHostel.shortName[0]}-101`
              )
            }
            className="w-full py-3 px-4 rounded-xl bg-[#fc8019] hover:bg-[#e56f0f] disabled:bg-[#d4d0c8] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {totalCount === 0
              ? "Add at least 1 dish"
              : isJoinMode
              ? `Join Batch ${targetBatch.code} · ${formatCurrency(grandTotal)}`
              : `Open New Hostel Batch · ${formatCurrency(grandTotal)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
