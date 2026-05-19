import { create } from "zustand";
import {
  createItem,
  updateItem,
  deleteItem,
  subscribeToItems,
  filterItems,
  computeBacklinks,
} from "../lib/items";
import {
  Item,
  ItemInput,
  ItemUpdate,
  ItemFilters,
  UIState,
  View,
} from "../types";

// ─── Items slice ────────────────────────────────────────────────────────────

interface ItemsSlice {
  items: Item[];
  loading: boolean;
  error: string | null;
  _unsubscribe: (() => void) | null;
  subscribe: (userId: string) => void;
  unsubscribe: () => void;
  create: (userId: string, input: ItemInput) => Promise<Item>;
  update: (userId: string, id: string, update: ItemUpdate) => Promise<void>;
  remove: (userId: string, id: string) => Promise<void>;
  getById: (id: string) => Item | undefined;
  getFiltered: (filters: ItemFilters) => Item[];
  getBacklinks: (id: string) => Item[];
}

// ─── UI slice ───────────────────────────────────────────────────────────────

interface UISlice extends UIState {
  setView: (view: View) => void;
  selectItem: (id: string | null) => void;
  openCreate: () => void;
  closeCreate: () => void;
  setFilters: (filters: Partial<ItemFilters>) => void;
  resetFilters: () => void;
}

// ─── Combined store ─────────────────────────────────────────────────────────

type Store = ItemsSlice & UISlice;

const defaultFilters: ItemFilters = {
  type: "all",
  tags: [],
  domain: "",
  priority: null,
  search: "",
  completed: null,
};

export const useStore = create<Store>((set, get) => ({
  // ── Items state ──
  items: [],
  loading: false,
  error: null,
  _unsubscribe: null,

  subscribe: (userId) => {
    get()._unsubscribe?.();
    set({ loading: true });
    const unsub = subscribeToItems(userId, (items) => {
      set({ items, loading: false });
    });
    set({ _unsubscribe: unsub });
  },

  unsubscribe: () => {
    get()._unsubscribe?.();
    set({ _unsubscribe: null, items: [] });
  },

  create: async (userId, input) => {
    const item = await createItem(userId, input);
    return item;
  },

  update: async (userId, id, update) => {
    await updateItem(userId, id, update);
  },

  remove: async (userId, id) => {
    await deleteItem(userId, id);
    // Clear selection if deleted item was selected
    if (get().selectedItemId === id) {
      set({ selectedItemId: null, activeView: "list" });
    }
  },

  getById: (id) => get().items.find((i) => i.id === id),

  getFiltered: (filters) => filterItems(get().items, filters),

  getBacklinks: (id) => computeBacklinks(get().items, id),

  // ── UI state ──
  activeView: "inbox",
  selectedItemId: null,
  isCreateOpen: false,
  filters: defaultFilters,

  setView: (view) => set({ activeView: view }),

  selectItem: (id) =>
    set({ selectedItemId: id, activeView: id ? "detail" : "list" }),

  openCreate: () => set({ isCreateOpen: true }),
  closeCreate: () => set({ isCreateOpen: false }),

  setFilters: (partial) =>
    set((s) => ({ filters: { ...s.filters, ...partial } })),

  resetFilters: () => set({ filters: defaultFilters }),
}));
