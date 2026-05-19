import { useCallback } from "react";
import { useStore } from "../store";
import { useAuth } from "./useAuth";
import { ItemInput, ItemUpdate } from "../types";
import toast from "react-hot-toast";

export function useItems() {
  const { user } = useAuth();
  const store = useStore();

  const create = useCallback(
    async (input: ItemInput) => {
      if (!user) return;
      try {
        const item = await store.create(user.uid, input);
        toast.success("Item créé ✓");
        return item;
      } catch (e: any) {
        toast.error("Erreur création: " + e.message);
      }
    },
    [user, store]
  );

  const update = useCallback(
    async (id: string, update: ItemUpdate) => {
      if (!user) return;
      try {
        await store.update(user.uid, id, update);
      } catch (e: any) {
        toast.error("Erreur mise à jour: " + e.message);
      }
    },
    [user, store]
  );

  const remove = useCallback(
    async (id: string) => {
      if (!user) return;
      try {
        await store.remove(user.uid, id);
        toast.success("Supprimé");
      } catch (e: any) {
        toast.error("Erreur suppression: " + e.message);
      }
    },
    [user, store]
  );

  return {
    items: store.items,
    loading: store.loading,
    create,
    update,
    remove,
    getById: store.getById,
    getFiltered: store.getFiltered,
    getBacklinks: store.getBacklinks,
  };
}
