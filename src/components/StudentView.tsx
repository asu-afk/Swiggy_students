import { useState } from "react";
import {
  ArrowRight,
  ChevronRight,
  Clock,
  Heart,
  LayoutGrid,
  Mic,
  Plus,
  Search,
  Sparkles,
  Tag,
  Timer,
  Utensils,
  Zap,
  Soup,
} from "lucide-react";
import type { Batch, Hostel, Restaurant } from "../types.ts";
import {
  formatCountdown,
  formatCurrency,
  getBatchEtaMinutes,
  getFeeForCount,
  getStatusLabel,
  SOLO_DELIVERY_FEE,
} from "../utils/batchMath.ts";
import { FeeLadder } from "./FeeLadder.tsx";

interface StudentViewProps {
  selectedHostel: Hostel;
  hostels: Hostel[];
  restaurants: Restaurant[];
  batches: Batch[];
  onSelectHostel: (hostelId: string) => void;
  onJoinBatch: (batch: Batch, prefillDishName?: string) => void;
  onStartNewBatch: (restaurant: Restaurant) => void;
  activeUserBatch: Batch | null;
  onOpenTracker: () => void;
  onOpenAiMatch: () => void;
  onOpenDeals: () => void;
  onOpenHostelDrops: () => void;
  onOpenHostWave: () => void;
}

type FeedFilter = "all" | "my-hostel" | "closing-soon" | "low-fee" | "bolt" | "budget";
type ServiceTab = "food" | "batch" | "instamart" | "dineout";
type QuickSegTab = "reorder" | "fast";

function FoodPhoto({
  src,
  alt,
  fallbackHue,
  className = "",
}: {
  src: string;
  alt: string;
  fallbackHue: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`w-full h-full bg-gradient-to-br ${fallbackHue} flex flex-col items-center justify-center gap-2 text-[#68645e] ${className}`}
      >
        <Utensils className="w-7 h-7 opacity-60" strokeWidth={1.6} />
        <span className="text-xs font-medium text-center px-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${className}`}
    />
  );
}

export function StudentView({
  selectedHostel,
  hostels,
  restaurants,
  batches,
  onSelectHostel,
  onJoinBatch,
  onStartNewBatch,
  activeUserBatch,
  onOpenTracker,
  onOpenAiMatch,
  onOpenDeals,
  onOpenHostelDrops,
  onOpenHostWave,
}: StudentViewProps) {
  const [serviceTab, setServiceTab] = useState<ServiceTab>("batch");
  const [filter, setFilter] = useState<FeedFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const [quickSeg, setQuickSeg] = useState<QuickSegTab>("reorder");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [popId, setPopId] = useState<string | null>(null);

  const restaurantMap = new Map(restaurants.map((r) => [r.id, r]));
  const hostelMap = new Map(hostels.map((h) => [h.id, h]));

  const openBatches = batches.filter((b) => b.status === "collecting");

  function toggleFavorite(restaurantId: string) {
    setFavorites((prev) =>
      prev.includes(restaurantId)
        ? prev.filter((id) => id !== restaurantId)
        : [...prev, restaurantId]
    );
    setPopId(restaurantId);
    window.setTimeout(() => {
      setPopId((curr) => (curr === restaurantId ? null : curr));
    }, 280);
  }

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const filteredBatches = openBatches
    .filter((batch) => {
      const rest = restaurantMap.get(batch.restaurantId);
      const hostel = hostelMap.get(batch.hostelId);
      if (!rest) return false;

      if (vegOnly && !rest.menu.some((m) => m.isVeg)) {
        return false;
      }

      if (normalizedSearch) {
        const matchesRest =
          rest.name.toLowerCase().includes(normalizedSearch) ||
          rest.cuisine.toLowerCase().includes(normalizedSearch);
        const matchesHostel = hostel?.name.toLowerCase().includes(normalizedSearch);
        const matchesDish = rest.menu.some((m) =>
          m.name.toLowerCase().includes(normalizedSearch)
        );
        if (!matchesRest && !matchesHostel && !matchesDish) return false;
      }

      if (filter === "my-hostel") {
        return (
          batch.hostelId === selectedHostel.id ||
          batch.mergedHostelIds.includes(selectedHostel.id)
        );
      }
      if (filter === "closing-soon") {
        return batch.secondsLeft <= 300;
      }
      if (filter === "low-fee") {
        return getFeeForCount(batch.orders.length) <= 12;
      }
      if (filter === "bolt") {
        return rest.avgPrepMins <= 15;
      }
      if (filter === "budget") {
        return rest.menu.some((m) => m.price <= 200);
      }
      return true;
    })
    .sort((a, b) => {
      const aMine =
        a.hostelId === selectedHostel.id ||
        a.mergedHostelIds.includes(selectedHostel.id)
          ? 0
          : 1;
      const bMine =
        b.hostelId === selectedHostel.id ||
        b.mergedHostelIds.includes(selectedHostel.id)
          ? 0
          : 1;
      if (aMine !== bMine) return aMine - bMine;
      return a.secondsLeft - b.secondsLeft;
    });

  const quickCarouselRestaurants = [...restaurants]
    .filter((r) => (!vegOnly ? true : r.menu.some((m) => m.isVeg)))
    .filter((r) => (quickSeg === "fast" ? r.avgPrepMins <= 15 : true))
    .sort((a, b) =>
      quickSeg === "fast" ? a.avgPrepMins - b.avgPrepMins : b.rating - a.rating
    );

  const hostelOpenCount = openBatches.filter(
    (b) =>
      b.hostelId === selectedHostel.id ||
      b.mergedHostelIds.includes(selectedHostel.id)
  ).length;

  const avgSaving =
    openBatches.length > 0
      ? Math.round(
          openBatches.reduce(
            (sum, b) => sum + (SOLO_DELIVERY_FEE - getFeeForCount(b.orders.length + 1)),
            0
          ) / openBatches.length
        )
      : 0;

  return (
    <div className="space-y-8">
      {/* =================================================== */}
      {/* 1. FESTIVE DARK GREEN SWIGGY HEADER HERO            */}
      {/* =================================================== */}
      <section className="header-festive-bg text-white rounded-3xl overflow-hidden relative px-4 sm:px-8 pt-5 pb-6">
        {/* Subtle festive snow dots */}
        <div
          className="absolute inset-0 pointer-events-none opacity-20"
          style={{
            backgroundImage: "radial-gradient(#ffffff 1.2px, transparent 1.2px)",
            backgroundSize: "34px 34px",
          }}
        />

        <div className="relative z-10 space-y-5">
          {/* Location Header Bar (NV J1 · KIIT, Odisha, India) */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <label htmlFor="hostel-select" className="sr-only">
                  Select hostel delivery location
                </label>
                <select
                  id="hostel-select"
                  value={selectedHostel.id}
                  onChange={(e) => onSelectHostel(e.target.value)}
                  className="bg-transparent text-white font-display font-extrabold text-lg tracking-tight leading-none focus:outline-none cursor-pointer pr-1"
                >
                  {hostels.map((h) => (
                    <option
                      key={h.id}
                      value={h.id}
                      className="text-[#1c1917] bg-white"
                    >
                      {h.name}
                    </option>
                  ))}
                </select>
                <ChevronRight className="w-4 h-4 text-white/90 pointer-events-none" />
              </div>
              <span className="text-xs text-gray-300 mt-0.5">
                {selectedHostel.gateLabel}
              </span>
            </div>

            <div className="flex items-center gap-3 text-xs text-white/90 tabular-nums">
              <span>{hostelOpenCount} open for {selectedHostel.shortName}</span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span className="font-semibold text-[#f5e396]">
                Avg ₹{avgSaving} saved
              </span>
            </div>
          </div>

          {/* 4 Service Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {(
              [
                { id: "batch", label: "Campus Batch", icon: "🍱", sub: `${openBatches.length} open` },
                { id: "food", label: "Food", icon: "🍔", sub: "Express" },
                { id: "instamart", label: "Instamart", icon: "🧺", sub: "9 mins" },
                { id: "dineout", label: "Dineout", icon: "🍽️", sub: "Near gate" },
              ] as const
            ).map((tab) => {
              const active = serviceTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setServiceTab(tab.id);
                    if (tab.id === "batch") setFilter("my-hostel");
                    if (tab.id === "food") setFilter("all");
                    if (tab.id === "instamart") setFilter("bolt");
                    if (tab.id === "dineout") setFilter("budget");
                  }}
                  className={`flex items-center justify-center sm:justify-start gap-2.5 px-3.5 py-2.5 rounded-t-2xl rounded-b-lg border transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? "border-[#32a852] bg-gradient-to-b from-[#0f451d] to-[#072911] text-white"
                      : "border-white/10 bg-white/5 hover:bg-white/10 text-gray-200"
                  }`}
                >
                  <span className="text-xl leading-none" aria-hidden="true">
                    {tab.icon}
                  </span>
                  <span className="flex flex-col items-start leading-tight">
                    <span className="text-xs font-bold">{tab.label}</span>
                    <span className="text-[10px] text-white/70">{tab.sub}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search Bar + Interactive VEG Toggle */}
          <div className="flex items-center gap-3">
            <div className="flex-1 bg-white rounded-2xl h-12 px-4 flex items-center justify-between shadow-sm">
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <Search className="w-4 h-4 text-gray-500 shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Try 'Biryani in 20 minutes' or 'NV J1'"
                  className="w-full text-sm text-gray-800 placeholder-gray-500 bg-transparent outline-none truncate font-medium"
                />
              </div>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="text-xs text-gray-500 hover:text-gray-800 mr-2 cursor-pointer"
                >
                  Clear
                </button>
              )}
              <div className="h-5 w-px bg-gray-200 mx-2 shrink-0" />
              <Mic className="w-4 h-4 text-[#fc8019] shrink-0" aria-hidden="true" />
            </div>

            {/* Interactive VEG Toggle Switch */}
            <button
              type="button"
              onClick={() => setVegOnly((v) => !v)}
              aria-pressed={vegOnly}
              aria-label="Toggle vegetarian dishes only"
              className="bg-white rounded-2xl h-12 w-16 flex flex-col items-center justify-center shadow-sm shrink-0 transition-transform active:scale-95 cursor-pointer"
            >
              <span className="text-[9px] font-extrabold text-gray-800 tracking-wide mb-1">
                VEG
              </span>
              <div
                className={`w-8 h-4 rounded-full p-0.5 flex items-center transition-colors ${
                  vegOnly ? "bg-[#0f8a65]" : "bg-gray-200"
                }`}
              >
                <div
                  className={`w-3 h-3 rounded-sm border-[1.5px] border-[#0f8a65] bg-white flex items-center justify-center transition-transform ${
                    vegOnly ? "translate-x-4" : "translate-x-0"
                  }`}
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-[#0f8a65]" />
                </div>
              </div>
            </button>
          </div>

          {/* Horizontal Filter Icon Strip */}
          <div className="flex items-center gap-6 overflow-x-auto no-scrollbar border-b border-white/10">
            {(
              [
                { id: "all", label: "All", icon: LayoutGrid },
                { id: "my-hostel", label: selectedHostel.shortName, icon: Sparkles },
                { id: "low-fee", label: "₹0 / ₹12 Fee", icon: Tag },
                { id: "closing-soon", label: "Closing Soon", icon: Timer },
                { id: "bolt", label: "Bolt 15m", icon: Zap },
                { id: "budget", label: "Under ₹200", icon: Soup },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`flex flex-col items-center shrink-0 pb-2.5 border-b-[3px] transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? "border-white text-white"
                      : "border-transparent text-gray-300 hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4 mb-1" />
                  <span className="text-[11px] font-semibold">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Festive Banner + 4 Promo Cards Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center pt-1">
            {/* Festive Centerpiece with subtle pine trees */}
            <div className="lg:col-span-5 relative py-4 text-center lg:text-left lg:px-6 overflow-hidden">
              <svg
                className="hidden sm:block absolute left-0 bottom-0 w-14 h-16 opacity-80 pointer-events-none"
                viewBox="0 0 64 80"
                fill="none"
              >
                <path
                  d="M32 6L12 34H22L8 56H20L4 74H60L44 56H56L42 34H52L32 6Z"
                  fill="#0d5220"
                />
                <circle cx="28" cy="24" r="2.2" fill="#ff4d4d" />
                <circle cx="38" cy="36" r="2.2" fill="#ffd166" />
                <circle cx="22" cy="48" r="2.2" fill="#ff4d4d" />
                <circle cx="32" cy="6" r="3.5" fill="#ffd166" />
              </svg>
              <svg
                className="hidden sm:block lg:hidden absolute right-0 bottom-0 w-14 h-16 opacity-80 pointer-events-none"
                viewBox="0 0 64 80"
                fill="none"
              >
                <path
                  d="M32 6L12 34H22L8 56H20L4 74H60L44 56H56L42 34H52L32 6Z"
                  fill="#0d5220"
                />
                <circle cx="34" cy="26" r="2.2" fill="#ffd166" />
                <circle cx="24" cy="38" r="2.2" fill="#ff4d4d" />
                <circle cx="32" cy="6" r="3.5" fill="#ffd166" />
              </svg>
              <div className="relative z-10 sm:pl-10 lg:pl-10">
                <p className="text-[11px] font-bold tracking-[0.2em] text-[#f5e396] uppercase mb-1">
                  Celebrate With {selectedHostel.shortName}
                </p>
                <h1 className="font-festive text-3xl sm:text-4xl font-black text-[#f5e396] leading-[1.05] tracking-tight">
                  ₹0 Delivery <span className="italic">Batches</span>
                </h1>
                <p className="text-xs text-white/75 mt-2 max-w-sm mx-auto lg:mx-0">
                  Team up with your KIIT hostel peers to unlock free delivery at 6+ orders.
                </p>
              </div>
            </div>

            {/* 4 Festive Promo Action Cards */}
            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={onOpenDeals}
                className="text-left h-[118px] rounded-2xl bg-gradient-to-br from-[#0e6b29] to-[#053313] border border-white/15 p-3 flex flex-col justify-between relative overflow-hidden hover:border-[#f5e396]/60 transition-colors cursor-pointer"
              >
                <p className="text-xs font-extrabold text-white leading-tight">
                  Merriest
                  <br />
                  Batch Deals
                </p>
                <div className="text-[#f5e396] font-mono text-sm font-bold tabular-nums">
                  Save ₹45
                </div>
              </button>

              <button
                type="button"
                onClick={onOpenHostelDrops}
                className="text-left h-[118px] rounded-2xl bg-gradient-to-br from-[#0e6b29] to-[#053313] border border-white/15 p-3 flex flex-col justify-between relative overflow-hidden hover:border-[#f5e396]/60 transition-colors cursor-pointer"
              >
                <p className="text-xs font-extrabold text-white leading-tight">
                  {selectedHostel.shortName}
                  <br />
                  Open Drops
                </p>
                <div className="text-[#f5e396] font-mono text-sm font-bold tabular-nums">
                  {hostelOpenCount} waves
                </div>
              </button>

              <button
                type="button"
                onClick={onOpenAiMatch}
                className="text-left h-[118px] rounded-2xl bg-gradient-to-br from-[#0e6b29] to-[#053313] border border-white/15 p-3 flex flex-col justify-between relative overflow-hidden hover:border-[#f5e396]/60 transition-colors cursor-pointer"
              >
                <p className="text-xs font-extrabold text-white leading-tight">
                  AI Batch
                  <br />
                  Matcher
                </p>
                <div className="text-[#f5e396] text-xs font-semibold">
                  Smart match →
                </div>
              </button>

              <button
                type="button"
                onClick={onOpenHostWave}
                className="text-left h-[118px] rounded-2xl bg-gradient-to-br from-[#0e6b29] to-[#053313] border border-white/15 p-3 flex flex-col justify-between relative overflow-hidden hover:border-[#f5e396]/60 transition-colors cursor-pointer"
              >
                <p className="text-xs font-extrabold text-white leading-tight">
                  Host Your
                  <br />
                  Hostel Wave
                </p>
                <div className="text-[#f5e396] text-xs font-semibold">
                  Start new →
                </div>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Active Batch Banner if User Joined */}
      {activeUserBatch && (
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 rounded-2xl bg-[#fff4ea] border border-[#fc8019]/25">
          <div className="space-y-0.5">
            <div className="text-sm font-semibold text-[#1c1917]">
              You&apos;re in Batch {activeUserBatch.code} ·{" "}
              {restaurantMap.get(activeUserBatch.restaurantId)?.name}
            </div>
            <div className="text-xs text-[#68645e] tabular-nums">
              {getStatusLabel(activeUserBatch.status)} ·{" "}
              {activeUserBatch.orders.length} orders batched · Fee{" "}
              {formatCurrency(getFeeForCount(activeUserBatch.orders.length))}
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenTracker}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#fc8019] hover:text-[#e56f0f] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            Track batch
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* =================================================== */}
      {/* 2. REORDER & FOOD IN 15 MINS QUICK CAROUSEL         */}
      {/* =================================================== */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="bg-[#f1f2f6] p-1 rounded-full grid grid-cols-2 w-full sm:w-80">
            <button
              type="button"
              onClick={() => setQuickSeg("reorder")}
              className={`rounded-full py-2 text-xs font-extrabold tracking-wide transition-all cursor-pointer whitespace-nowrap ${
                quickSeg === "reorder"
                  ? "bg-white text-[#fc8019] shadow-xs"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              REORDER
            </button>
            <button
              type="button"
              onClick={() => setQuickSeg("fast")}
              className={`rounded-full py-2 text-xs font-bold tracking-wide transition-all cursor-pointer whitespace-nowrap ${
                quickSeg === "fast"
                  ? "bg-white text-[#fc8019] shadow-xs"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              FOOD IN 15 MINS
            </button>
          </div>
          <span className="text-xs text-[#68645e]">
            Tap a kitchen to join its open batch or start a new drop for {selectedHostel.shortName}
          </span>
        </div>

        <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
          {quickCarouselRestaurants.map((rest) => {
            const matchingBatch = openBatches.find((b) => b.restaurantId === rest.id);
            const fee = matchingBatch
              ? getFeeForCount(matchingBatch.orders.length + 1)
              : SOLO_DELIVERY_FEE;
            const isFav = favorites.includes(rest.id);

            return (
              <div
                key={rest.id}
                onClick={() =>
                  matchingBatch ? onJoinBatch(matchingBatch) : onStartNewBatch(rest)
                }
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    matchingBatch ? onJoinBatch(matchingBatch) : onStartNewBatch(rest);
                  }
                }}
                className="group min-w-[185px] max-w-[185px] shrink-0 cursor-pointer"
              >
                <div className="relative h-[165px] rounded-2xl overflow-hidden bg-[#f3f1ed] border border-[#e7e5e0]">
                  <FoodPhoto
                    src={rest.imageUrl}
                    alt={rest.name}
                    fallbackHue={rest.fallbackHue}
                  />
                  <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
                  <button
                    type="button"
                    aria-label={isFav ? `Remove ${rest.name} from favorites` : `Save ${rest.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(rest.id);
                    }}
                    className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/45 backdrop-blur-xs flex items-center justify-center text-white hover:bg-black/65 transition-colors cursor-pointer ${
                      popId === rest.id ? "heart-pop" : ""
                    }`}
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        isFav ? "fill-[#fc8019] text-[#fc8019]" : "text-white"
                      }`}
                    />
                  </button>
                  <div className="absolute bottom-2.5 inset-x-3 text-white">
                    <div className="text-[11px] font-extrabold tracking-tight uppercase">
                      {matchingBatch
                        ? fee === 0
                          ? "₹0 Free Batch Drop"
                          : `Batch Fee ₹${fee}`
                        : "Start New Batch"}
                    </div>
                    <div className="text-[10px] text-white/80 tabular-nums">
                      {rest.avgPrepMins} mins · {rest.distanceKm} km
                    </div>
                  </div>
                </div>
                <div className="pt-2 space-y-0.5">
                  <div className="font-display text-sm font-bold text-[#1c1917] truncate">
                    {rest.name}
                  </div>
                  <div className="text-xs text-[#68645e] truncate tabular-nums">
                    {rest.rating.toFixed(1)} · {rest.cuisine}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* =================================================== */}
      {/* 3. LIVE HOSTEL BATCH FEED                           */}
      {/* =================================================== */}
      <section id="student-batches" className="space-y-5 scroll-mt-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-3 border-b border-[#e7e5e0]">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-[#1c1917]">
              Live Hostel Batches · {selectedHostel.shortName}
            </h2>
            <p className="text-sm text-[#68645e]">
              Every peer order lowers the delivery fee for everyone in that batch.
            </p>
          </div>
          {(filter !== "all" || vegOnly || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setFilter("all");
                setVegOnly(false);
                setSearchQuery("");
              }}
              className="text-xs font-semibold text-[#fc8019] hover:text-[#e56f0f] cursor-pointer whitespace-nowrap"
            >
              Reset filters
            </button>
          )}
        </div>

        {filteredBatches.length === 0 ? (
          <div className="bg-white border border-[#e7e5e0] rounded-2xl p-10 text-center space-y-3">
            <div className="text-base font-semibold text-[#1c1917]">
              No open batches match your current search or filter.
            </div>
            <p className="text-sm text-[#68645e]">
              Clear your filters or start a new hostel batch below.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilter("all");
                setVegOnly(false);
                setSearchQuery("");
              }}
              className="px-4 py-2 rounded-lg bg-[#fc8019] hover:bg-[#e56f0f] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Show All Open Batches
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredBatches.map((batch) => {
              const restaurant = restaurantMap.get(batch.restaurantId);
              const hostel = hostelMap.get(batch.hostelId);
              if (!restaurant || !hostel) return null;

              const isMyHostel =
                batch.hostelId === selectedHostel.id ||
                batch.mergedHostelIds.includes(selectedHostel.id);
              const isClosingSoon = batch.secondsLeft <= 180;
              const feeIfJoin = getFeeForCount(batch.orders.length + 1);
              const etaMins = getBatchEtaMinutes(batch, restaurant);

              return (
                <article
                  key={batch.id}
                  className="group bg-white border border-[#e7e5e0] hover:border-[#d4d0c8] rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#f3f1ed]">
                    <FoodPhoto
                      src={restaurant.imageUrl}
                      alt={restaurant.name}
                      fallbackHue={restaurant.fallbackHue}
                    />
                    <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
                    <div className="absolute bottom-3 inset-x-4 flex items-end justify-between gap-2 text-white">
                      <div>
                        <div className="text-[11px] font-medium text-white/85">
                          {hostel.shortName}
                          {batch.mergedHostelIds.length > 0
                            ? ` + ${batch.mergedHostelIds
                                .map((id) => hostelMap.get(id)?.shortName)
                                .filter(Boolean)
                                .join(", ")}`
                            : ""}
                          {isMyHostel ? " · Your hostel" : ""}
                        </div>
                        <h3 className="font-display text-lg font-bold leading-tight">
                          {restaurant.name}
                        </h3>
                      </div>
                      <div
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md font-mono text-xs font-semibold tabular-nums shrink-0 ${
                          isClosingSoon
                            ? "bg-[#b45309] text-white"
                            : "bg-black/60 text-white backdrop-blur-xs"
                        }`}
                      >
                        <Clock className="w-3 h-3" />
                        {formatCountdown(batch.secondsLeft)}
                      </div>
                    </div>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#68645e] tabular-nums">
                        <span>
                          Batch {batch.code} · {batch.orders.length} orders · ~{etaMins} min
                        </span>
                        <span className="font-medium text-[#1c1917]">
                          {restaurant.rating.toFixed(1)}
                        </span>
                      </div>

                      <FeeLadder orderCount={batch.orders.length} />

                      <div className="text-xs text-[#68645e] truncate">
                        {batch.orders
                          .slice(0, 3)
                          .map((o) => o.studentName.split(" ")[0])
                          .join(", ")}
                        {batch.orders.length > 3
                          ? ` + ${batch.orders.length - 3} more`
                          : ""}{" "}
                        · {restaurant.cuisine}
                      </div>
                    </div>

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
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* =================================================== */}
      {/* 4. START A NEW BATCH                                */}
      {/* =================================================== */}
      <section
        id="start-batch-section"
        className="space-y-5 pt-4 border-t border-[#e7e5e0] scroll-mt-24"
      >
        <div className="space-y-1">
          <h2 className="font-display text-xl font-bold text-[#1c1917]">
            Start a New Batch for {selectedHostel.shortName}
          </h2>
          <p className="text-sm text-[#68645e]">
            Pick any campus kitchen and open a 10 or 20-minute window for neighbors to join and split delivery.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {restaurants.map((rest) => {
            const existingBatch = openBatches.find(
              (b) => b.restaurantId === rest.id && b.hostelId === selectedHostel.id
            );
            return (
              <div
                key={rest.id}
                className="bg-white border border-[#e7e5e0] rounded-xl p-4 flex flex-col justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="font-display text-sm font-bold text-[#1c1917] leading-snug">
                    {rest.name}
                  </div>
                  <div className="text-xs text-[#68645e] tabular-nums">
                    {rest.avgPrepMins} min prep · {rest.distanceKm} km
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    existingBatch ? onJoinBatch(existingBatch) : onStartNewBatch(rest)
                  }
                  className={`w-full py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    existingBatch
                      ? "bg-[#fff4ea] text-[#fc8019] hover:bg-[#fc8019] hover:text-white"
                      : "bg-[#f3f1ed] text-[#1c1917] hover:bg-[#1c1917] hover:text-white"
                  }`}
                >
                  {existingBatch ? (
                    <>Join {existingBatch.code}</>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      Open Batch
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
