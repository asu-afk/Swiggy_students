import { useEffect, useState } from "react";
import { ShoppingBag } from "lucide-react";
import {
  CAMPUS_HOSTELS,
  CAMPUS_RESTAURANTS,
  createInitialBatches,
  createInitialSoloOrders,
} from "./data/campusData.ts";
import type {
  Batch,
  BatchStatus,
  CartState,
  MenuItem,
  Restaurant,
  SoloOrder,
  ToastNotice,
  WorkspaceView,
} from "./types.ts";
import { getFeeForCount } from "./utils/batchMath.ts";
import { StudentView } from "./components/StudentView.tsx";
import { AiMatchView } from "./components/AiMatchView.tsx";
import { BatchDealsView } from "./components/BatchDealsView.tsx";
import { HostelDropsView } from "./components/HostelDropsView.tsx";
import { HostWaveView } from "./components/HostWaveView.tsx";
import { RestaurantView } from "./components/RestaurantView.tsx";
import { OpsView } from "./components/OpsView.tsx";
import { CartDrawer } from "./components/CartDrawer.tsx";
import { OrderTrackerDrawer } from "./components/OrderTrackerDrawer.tsx";

const STORAGE_KEY = "swiggy_campus_batch_state_v1";

interface PersistedState {
  batches: Batch[];
  soloOrders: SoloOrder[];
  selectedHostelId: string;
  activeUserBatchId: string | null;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.batches) && Array.isArray(parsed.soloOrders)) {
        return {
          batches: parsed.batches,
          soloOrders: parsed.soloOrders,
          selectedHostelId:
            typeof parsed.selectedHostelId === "string"
              ? parsed.selectedHostelId
              : CAMPUS_HOSTELS[0].id,
          activeUserBatchId: parsed.activeUserBatchId ?? null,
        };
      }
    }
  } catch {
    // Ignore storage read errors and fall back to fresh seed data.
  }
  return {
    batches: createInitialBatches(),
    soloOrders: createInitialSoloOrders(),
    selectedHostelId: CAMPUS_HOSTELS[0].id,
    activeUserBatchId: null,
  };
}

export default function App() {
  const initial = loadInitialState();

  const [view, setView] = useState<WorkspaceView>("student");
  const [batches, setBatches] = useState<Batch[]>(initial.batches);
  const [soloOrders, setSoloOrders] = useState<SoloOrder[]>(initial.soloOrders);
  const [selectedHostelId, setSelectedHostelId] = useState<string>(
    initial.selectedHostelId
  );
  const [activeUserBatchId, setActiveUserBatchId] = useState<string | null>(
    initial.activeUserBatchId
  );

  const [toast, setToast] = useState<ToastNotice | null>(null);

  const [cartOpen, setCartOpen] = useState(false);
  const [trackerOpen, setTrackerOpen] = useState(false);
  const [cart, setCart] = useState<CartState>({
    mode: "join",
    restaurantId: null,
    targetBatchId: null,
    newBatchHostelId: initial.selectedHostelId,
    newBatchWindowSecs: 600,
    items: [],
  });

  const selectedHostel =
    CAMPUS_HOSTELS.find((h) => h.id === selectedHostelId) ?? CAMPUS_HOSTELS[0];

  function notify(message: string, tone: ToastNotice["tone"] = "default") {
    const id = `toast-${Date.now()}`;
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3400);
  }

  // Persist simulation state cleanly in localStorage
  useEffect(() => {
    try {
      const payload: PersistedState = {
        batches,
        soloOrders,
        selectedHostelId,
        activeUserBatchId,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [batches, soloOrders, selectedHostelId, activeUserBatchId]);

  // Live 1-second simulation ticker for cutoff countdowns
  useEffect(() => {
    const interval = window.setInterval(() => {
      setBatches((prev) =>
        prev.map((batch) => {
          if (batch.status !== "collecting") return batch;
          const nextSecs = Math.max(0, batch.secondsLeft - 1);
          if (nextSecs === 0) {
            return {
              ...batch,
              secondsLeft: 0,
              status: "preparing",
              riderName: batch.riderName ?? "Ravi M.",
            };
          }
          return { ...batch, secondsLeft: nextSecs };
        })
      );
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  function handleJoinBatch(batch: Batch, prefillDishName?: string) {
    const rest = CAMPUS_RESTAURANTS.find((r) => r.id === batch.restaurantId);
    if (!rest) return;
    const prefillItem = prefillDishName
      ? rest.menu.find((m) =>
          prefillDishName.toLowerCase().includes(m.name.toLowerCase().slice(0, 12))
        )
      : rest.menu.find((m) => m.bestseller);

    setCart({
      mode: "join",
      restaurantId: rest.id,
      targetBatchId: batch.id,
      newBatchHostelId: batch.hostelId,
      newBatchWindowSecs: 600,
      items: prefillItem ? [{ menuItem: prefillItem, quantity: 1 }] : [],
    });
    setCartOpen(true);
  }

  function handleStartNewBatch(restaurant: Restaurant, windowSecs = 600) {
    const defaultItem = restaurant.menu[0];
    setCart({
      mode: "new",
      restaurantId: restaurant.id,
      targetBatchId: null,
      newBatchHostelId: selectedHostel.id,
      newBatchWindowSecs: windowSecs,
      items: defaultItem ? [{ menuItem: defaultItem, quantity: 1 }] : [],
    });
    setCartOpen(true);
  }

  function handleUpdateCartQty(item: MenuItem, delta: number) {
    setCart((prev) => {
      const existing = prev.items.find((ci) => ci.menuItem.id === item.id);
      if (!existing && delta > 0) {
        return { ...prev, items: [...prev.items, { menuItem: item, quantity: delta }] };
      }
      if (!existing) return prev;
      const nextQty = existing.quantity + delta;
      if (nextQty <= 0) {
        return {
          ...prev,
          items: prev.items.filter((ci) => ci.menuItem.id !== item.id),
        };
      }
      return {
        ...prev,
        items: prev.items.map((ci) =>
          ci.menuItem.id === item.id ? { ...ci, quantity: nextQty } : ci
        ),
      };
    });
  }

  function handleConfirmOrder(studentName: string, roomLabel: string) {
    if (!cart.restaurantId || cart.items.length === 0) return;
    const subtotal = cart.items.reduce(
      (sum, ci) => sum + ci.menuItem.price * ci.quantity,
      0
    );
    const lineItems = cart.items.map((ci) => ({
      menuItemId: ci.menuItem.id,
      name: ci.menuItem.name,
      price: ci.menuItem.price,
      quantity: ci.quantity,
      isVeg: ci.menuItem.isVeg,
    }));

    if (cart.mode === "join" && cart.targetBatchId) {
      const target = batches.find((b) => b.id === cart.targetBatchId);
      if (!target) return;
      const nextFee = getFeeForCount(target.orders.length + 1);

      setBatches((prev) =>
        prev.map((b) =>
          b.id === target.id
            ? {
                ...b,
                orders: [
                  ...b.orders,
                  {
                    id: `ord-user-${Date.now()}`,
                    studentName,
                    roomLabel,
                    items: lineItems,
                    subtotal,
                    joinedAtLabel: "Just now",
                    isUserOrder: true,
                  },
                ],
              }
            : b
        )
      );
      setActiveUserBatchId(target.id);
      setCartOpen(false);
      setTrackerOpen(true);
      notify(
        `Joined Batch ${target.code} — delivery fee is now ${
          nextFee === 0 ? "FREE" : `₹${nextFee}`
        } for everyone.`,
        "success"
      );
    } else {
      const codeNum = 125 + batches.length;
      const newBatch: Batch = {
        id: `batch-b${codeNum}-${Date.now()}`,
        code: `B${codeNum}`,
        restaurantId: cart.restaurantId,
        hostelId: cart.newBatchHostelId,
        mergedHostelIds: [],
        status: "collecting",
        secondsLeft: cart.newBatchWindowSecs,
        initialWindowSecs: cart.newBatchWindowSecs,
        createdByLabel: `Started by ${studentName} · ${roomLabel}`,
        orders: [
          {
            id: `ord-user-${Date.now()}`,
            studentName,
            roomLabel,
            items: lineItems,
            subtotal,
            joinedAtLabel: "Just now",
            isUserOrder: true,
          },
        ],
      };
      setBatches((prev) => [newBatch, ...prev]);
      setActiveUserBatchId(newBatch.id);
      setCartOpen(false);
      setTrackerOpen(true);
      notify(
        `Opened Batch ${newBatch.code} — neighbors can join for the next ${
          cart.newBatchWindowSecs / 60
        } minutes.`,
        "success"
      );
    }
  }

  function handleAdvanceBatchStatus(batchId: string, nextStatus: BatchStatus) {
    setBatches((prev) =>
      prev.map((b) =>
        b.id === batchId
          ? {
              ...b,
              status: nextStatus,
              secondsLeft: nextStatus === "collecting" ? b.secondsLeft : 0,
              riderName:
                nextStatus === "dispatched" ? b.riderName ?? "Kiran P." : b.riderName,
            }
          : b
      )
    );
    const label =
      nextStatus === "preparing"
        ? "sent to kitchen"
        : nextStatus === "dispatched"
        ? "dispatched with rider"
        : "delivered at hostel gate";
    const batch = batches.find((b) => b.id === batchId);
    notify(`Batch ${batch?.code ?? ""} ${label}.`, "success");
  }

  function handleMergeSoloIntoBatch(soloId: string, targetBatchId: string) {
    const solo = soloOrders.find((s) => s.id === soloId);
    const target = batches.find((b) => b.id === targetBatchId);
    if (!solo || !target) return;

    setSoloOrders((prev) => prev.filter((s) => s.id !== soloId));
    setBatches((prev) =>
      prev.map((b) => {
        if (b.id !== targetBatchId) return b;
        const merged =
          solo.hostelId !== b.hostelId && !b.mergedHostelIds.includes(solo.hostelId)
            ? [...b.mergedHostelIds, solo.hostelId]
            : b.mergedHostelIds;
        return {
          ...b,
          mergedHostelIds: merged,
          orders: [
            ...b.orders,
            {
              id: `merged-${solo.id}`,
              studentName: solo.studentName,
              roomLabel: solo.roomLabel,
              items: solo.items,
              subtotal: solo.subtotal,
              joinedAtLabel: "Merged by Ops",
            },
          ],
        };
      })
    );
    notify(
      `Merged ${solo.studentName}'s solo order into Batch ${target.code} — 1 redundant trip eliminated.`,
      "success"
    );
  }

  const cartRestaurant = cart.restaurantId
    ? CAMPUS_RESTAURANTS.find((r) => r.id === cart.restaurantId) ?? null
    : null;
  const cartTargetBatch = cart.targetBatchId
    ? batches.find((b) => b.id === cart.targetBatchId) ?? null
    : null;
  const activeUserBatch = activeUserBatchId
    ? batches.find((b) => b.id === activeUserBatchId) ?? null
    : null;
  const cartItemCount = cart.items.reduce((sum, ci) => sum + ci.quantity, 0);

  return (
    <div className="min-h-screen bg-[#faf9f7] text-[#1c1917] flex flex-col">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-[#e7e5e0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Logo */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setView("student");
            }}
            aria-label="Swiggy Campus home"
            className="inline-flex items-center whitespace-nowrap shrink-0"
          >
            <img
              src="/assets/aistudio/image_7a717174.png"
              alt="Swiggy"
              className="h-8 w-auto object-contain"
            />
          </a>

          {/* Zone 2: Concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#68645e]">
            <button
              type="button"
              onClick={() => setView("student")}
              className={`hover:text-[#1c1917] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === "student" ? "text-[#1c1917] underline underline-offset-8 decoration-[#fc8019] decoration-2" : ""
              }`}
            >
              Batches
            </button>
            <button
              type="button"
              onClick={() => {
                setView("ai-match");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`hover:text-[#1c1917] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === "ai-match" ? "text-[#1c1917] underline underline-offset-8 decoration-[#fc8019] decoration-2" : ""
              }`}
            >
              AI Match
            </button>
            <button
              type="button"
              onClick={() => setView("restaurant")}
              className={`hover:text-[#1c1917] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === "restaurant" ? "text-[#1c1917] underline underline-offset-8 decoration-[#fc8019] decoration-2" : ""
              }`}
            >
              Restaurant
            </button>
            <button
              type="button"
              onClick={() => setView("ops")}
              className={`hover:text-[#1c1917] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === "ops" ? "text-[#1c1917] underline underline-offset-8 decoration-[#fc8019] decoration-2" : ""
              }`}
            >
              Swiggy Ops
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                if (activeUserBatch) {
                  setTrackerOpen(true);
                } else if (cartRestaurant) {
                  setCartOpen(true);
                } else {
                  const firstOpen = batches.find((b) => b.status === "collecting");
                  if (firstOpen) handleJoinBatch(firstOpen);
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#fc8019] hover:bg-[#e56f0f] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              {activeUserBatch
                ? `Batch ${activeUserBatch.code}`
                : cartItemCount > 0
                ? `Cart (${cartItemCount})`
                : "Join Batch"}
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Toolbar: Role Switcher + Hostel Selector + Live Simulation Controls */}
      <div className="border-b border-[#e7e5e0] bg-[#f3f1ed]/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Perspective Switcher */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#e7e5e0]/70">
              {(
                [
                  { id: "student", label: "Student" },
                  { id: "ai-match", label: "AI Batch Match" },
                  { id: "restaurant", label: "Restaurant" },
                  { id: "ops", label: "Swiggy Ops" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setView(tab.id)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    view === tab.id
                      ? "bg-white text-[#1c1917] shadow-xs"
                      : "text-[#68645e] hover:text-[#1c1917]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

          </div>

        </div>
      </div>

      {/* Main Content */}
      <main id="top" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {view === "student" && (
          <StudentView
            selectedHostel={selectedHostel}
            hostels={CAMPUS_HOSTELS}
            restaurants={CAMPUS_RESTAURANTS}
            batches={batches}
            onSelectHostel={setSelectedHostelId}
            onJoinBatch={handleJoinBatch}
            onStartNewBatch={handleStartNewBatch}
            activeUserBatch={activeUserBatch}
            onOpenTracker={() => setTrackerOpen(true)}
            onOpenAiMatch={() => {
              setView("ai-match");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onOpenDeals={() => {
              setView("deals");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onOpenHostelDrops={() => {
              setView("hostel-drops");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onOpenHostWave={() => {
              setView("host-wave");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {view === "ai-match" && (
          <AiMatchView
            selectedHostel={selectedHostel}
            hostels={CAMPUS_HOSTELS}
            restaurants={CAMPUS_RESTAURANTS}
            batches={batches}
            onSelectHostel={setSelectedHostelId}
            onJoinBatch={handleJoinBatch}
            onBackToFeed={() => {
              setView("student");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {view === "deals" && (
          <BatchDealsView
            selectedHostel={selectedHostel}
            hostels={CAMPUS_HOSTELS}
            restaurants={CAMPUS_RESTAURANTS}
            batches={batches}
            onJoinBatch={handleJoinBatch}
            onBackToFeed={() => {
              setView("student");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {view === "hostel-drops" && (
          <HostelDropsView
            selectedHostel={selectedHostel}
            hostels={CAMPUS_HOSTELS}
            restaurants={CAMPUS_RESTAURANTS}
            batches={batches}
            onSelectHostel={setSelectedHostelId}
            onJoinBatch={handleJoinBatch}
            onOpenHostWave={() => {
              setView("host-wave");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onBackToFeed={() => {
              setView("student");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            activeUserBatchId={activeUserBatchId}
            onOpenTracker={() => setTrackerOpen(true)}
          />
        )}

        {view === "host-wave" && (
          <HostWaveView
            selectedHostel={selectedHostel}
            hostels={CAMPUS_HOSTELS}
            restaurants={CAMPUS_RESTAURANTS}
            batches={batches}
            onSelectHostel={setSelectedHostelId}
            onStartNewBatch={handleStartNewBatch}
            onJoinBatch={handleJoinBatch}
            onBackToFeed={() => {
              setView("student");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {view === "restaurant" && (
          <RestaurantView
            restaurants={CAMPUS_RESTAURANTS}
            hostels={CAMPUS_HOSTELS}
            batches={batches}
            onAdvanceBatchStatus={handleAdvanceBatchStatus}
          />
        )}

        {view === "ops" && (
          <OpsView
            hostels={CAMPUS_HOSTELS}
            restaurants={CAMPUS_RESTAURANTS}
            batches={batches}
            soloOrders={soloOrders}
            onMergeSoloIntoBatch={handleMergeSoloIntoBatch}
            onAdvanceBatchStatus={handleAdvanceBatchStatus}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#e7e5e0] bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#68645e]">
          <span>Swiggy CampusBatch · Interactive Three-Sided Delivery Prototype</span>
          <span>Live local simulation · AI matching powered by Gemini</span>
        </div>
      </footer>

      {/* Slide-Over Drawers */}
      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        restaurant={cartRestaurant}
        targetBatch={cartTargetBatch}
        hostels={CAMPUS_HOSTELS}
        selectedHostel={selectedHostel}
        onUpdateQty={handleUpdateCartQty}
        onChangeNewBatchHostel={(hostelId) =>
          setCart((prev) => ({ ...prev, newBatchHostelId: hostelId }))
        }
        onChangeNewBatchWindow={(secs) =>
          setCart((prev) => ({ ...prev, newBatchWindowSecs: secs }))
        }
        onConfirmOrder={handleConfirmOrder}
      />

      <OrderTrackerDrawer
        isOpen={trackerOpen}
        onClose={() => setTrackerOpen(false)}
        batch={activeUserBatch}
        restaurant={
          activeUserBatch
            ? CAMPUS_RESTAURANTS.find((r) => r.id === activeUserBatch.restaurantId) ??
              null
            : null
        }
        hostel={
          activeUserBatch
            ? CAMPUS_HOSTELS.find((h) => h.id === activeUserBatch.hostelId) ?? null
            : null
        }
      />

      {/* Toast Notice */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-xl border text-xs font-medium shadow-lg animate-toast-rise ${
            toast.tone === "success"
              ? "bg-[#15803d] border-[#15803d] text-white"
              : toast.tone === "warning"
              ? "bg-[#1c1917] border-[#1c1917] text-white"
              : "bg-white border-[#e7e5e0] text-[#1c1917]"
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
