import {
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebase";
import { Item, ItemInput, ItemUpdate, ItemFilters } from "../types";
import { v4 as uuidv4 } from "uuid";

// ─── Collection helper ─────────────────────────────────────────────────────

const itemsCol = (userId: string) =>
  collection(db, "users", userId, "items");

// ─── Converters ────────────────────────────────────────────────────────────

function toItem(docData: any, id: string): Item {
  return {
    ...docData,
    id,
    createdAt: docData.createdAt?.toMillis?.() ?? Date.now(),
    updatedAt: docData.updatedAt?.toMillis?.() ?? Date.now(),
    dueDate: docData.dueDate?.toMillis?.() ?? null,
  } as Item;
}

// ─── CRUD ──────────────────────────────────────────────────────────────────

export async function createItem(
  userId: string,
  input: ItemInput
): Promise<Item> {
  const id = uuidv4();
  const now = Date.now();
  const item: Item = {
    ...input,
    id,
    userId,
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(doc(itemsCol(userId), id), {
    ...item,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return item;
}

export async function updateItem(
  userId: string,
  id: string,
  update: ItemUpdate
): Promise<void> {
  await updateDoc(doc(itemsCol(userId), id), {
    ...update,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteItem(userId: string, id: string): Promise<void> {
  await deleteDoc(doc(itemsCol(userId), id));
}

export async function getItem(
  userId: string,
  id: string
): Promise<Item | null> {
  const snap = await getDoc(doc(itemsCol(userId), id));
  if (!snap.exists()) return null;
  return toItem(snap.data(), snap.id);
}

// ─── Real-time subscription ────────────────────────────────────────────────

export function subscribeToItems(
  userId: string,
  onChange: (items: Item[]) => void
): Unsubscribe {
  const q = query(itemsCol(userId), orderBy("updatedAt", "desc"));
  return onSnapshot(q, (snap) => {
    const items = snap.docs.map((d) => toItem(d.data(), d.id));
    onChange(items);
  });
}

// ─── Backlinks ─────────────────────────────────────────────────────────────

/**
 * Returns all items that reference a given item ID in their `links` array.
 * This is computed client-side from the full item list for simplicity.
 * For large datasets, maintain a `backlinks` sub-collection on write.
 */
export function computeBacklinks(
  items: Item[],
  targetId: string
): Item[] {
  return items.filter((item) => item.links.includes(targetId));
}

// ─── Search (client-side for MVP) ──────────────────────────────────────────

export function filterItems(items: Item[], filters: ItemFilters): Item[] {
  return items.filter((item) => {
    if (filters.type && filters.type !== "all" && item.type !== filters.type)
      return false;
    if (filters.domain && item.domain !== filters.domain) return false;
    if (filters.priority && item.priority !== filters.priority) return false;
    if (
      filters.tags &&
      filters.tags.length > 0 &&
      !filters.tags.some((t) => item.tags.includes(t))
    )
      return false;
    if (filters.completed != null && item.completed !== filters.completed)
      return false;
    if (filters.search) {
      const q = filters.search.toLowerCase();
      const hit =
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q)) ||
        item.domain.toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });
}
