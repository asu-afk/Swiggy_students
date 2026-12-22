export type WorkspaceView =
  | "student"
  | "ai-match"
  | "deals"
  | "hostel-drops"
  | "host-wave"
  | "restaurant"
  | "ops";

export type BatchStatus = "collecting" | "preparing" | "dispatched" | "delivered";

export type ClusterZone = "North Quad" | "South Ring" | "Central Gate";

export interface Hostel {
  id: string;
  name: string;
  shortName: string;
  clusterZone: ClusterZone;
  gateLabel: string;
  residentCount: number;
  x: number;
  y: number;
  distanceFromCorridorKm: number;
}

export interface MenuItem {
  id: string;
  name: string;
  price: number;
  isVeg: boolean;
  description: string;
  prepMins: number;
  bestseller?: boolean;
}

export interface Restaurant {
  id: string;
  name: string;
  cuisine: string;
  rating: number;
  avgPrepMins: number;
  distanceKm: number;
  corridorX: number;
  corridorY: number;
  imageUrl: string;
  fallbackHue: string;
  menu: MenuItem[];
}

export interface OrderLineItem {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  isVeg: boolean;
}

export interface StudentOrder {
  id: string;
  studentName: string;
  roomLabel: string;
  items: OrderLineItem[];
  subtotal: number;
  joinedAtLabel: string;
  isUserOrder?: boolean;
}

export interface Batch {
  id: string;
  code: string;
  restaurantId: string;
  hostelId: string;
  mergedHostelIds: string[];
  status: BatchStatus;
  secondsLeft: number;
  initialWindowSecs: number;
  orders: StudentOrder[];
  createdByLabel: string;
  riderName?: string;
}

export interface SoloOrder {
  id: string;
  studentName: string;
  roomLabel: string;
  restaurantId: string;
  hostelId: string;
  items: OrderLineItem[];
  subtotal: number;
  waitingMins: number;
}

export interface CartItem {
  menuItem: MenuItem;
  quantity: number;
}

export interface CartState {
  mode: "join" | "new";
  restaurantId: string | null;
  targetBatchId: string | null;
  newBatchHostelId: string;
  newBatchWindowSecs: number;
  items: CartItem[];
}

export interface AiBatchRecommendation {
  batchId: string;
  reason: string;
  tradeoff: string;
  suggestedDish: string;
}

export interface AiMatchResponse {
  summary: string;
  recommendations: AiBatchRecommendation[];
}

export interface AiMergeSuggestion {
  soloId: string;
  targetBatchId: string;
  rationale: string;
  estimatedDistanceSavedKm: number;
}

export interface AiOpsResponse {
  headline: string;
  suggestions: AiMergeSuggestion[];
}

export interface ToastNotice {
  id: string;
  message: string;
  tone: "default" | "success" | "warning";
}
