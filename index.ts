// ─── Core Data Model ───────────────────────────────────────────────────────

export type ItemType = "note" | "task" | "idea" | "project";

export type Priority = 1 | 2 | 3;

export interface Item {
  id: string;
  type: ItemType;
  title: string;
  content: string;
  tags: string[];
  domain: string;
  priority: Priority;
  duration: number; // minutes
  dueDate: number | null; // timestamp
  links: string[]; // IDs of related items
  createdAt: number; // timestamp
  updatedAt: number; // timestamp
  userId: string;
  // task-specific
  completed?: boolean;
}

export type ItemInput = Omit<Item, "id" | "createdAt" | "updatedAt" | "userId">;

export type ItemUpdate = Partial<Omit<Item, "id" | "createdAt" | "userId">>;

// ─── Filters ───────────────────────────────────────────────────────────────

export interface ItemFilters {
  type?: ItemType | "all";
  tags?: string[];
  domain?: string;
  priority?: Priority | null;
  search?: string;
  completed?: boolean | null;
}

// ─── Graph / Links ─────────────────────────────────────────────────────────

export interface BacklinkMap {
  [itemId: string]: string[]; // itemId → array of IDs that link to it
}

// ─── Auth ──────────────────────────────────────────────────────────────────

export interface User {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

// ─── UI State ──────────────────────────────────────────────────────────────

export type View = "inbox" | "list" | "detail" | "search";

export interface UIState {
  activeView: View;
  selectedItemId: string | null;
  isCreateOpen: boolean;
  filters: ItemFilters;
}
