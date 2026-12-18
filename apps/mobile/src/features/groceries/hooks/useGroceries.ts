import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { groceriesApi } from '../api/groceries.api';
import {
  CreateGroceryItemDto,
  CreateGroceryListDto,
  GroceryItem,
  GroceryList,
  UpdateGroceryItemDto,
  UpdateGroceryListDto,
} from '../types/groceries.types';

export const GROCERY_LISTS_QUERY_KEY = ['grocery-lists'] as const;

export const groceryListDetailQueryKey = (id: string) =>
  ['grocery-lists', 'detail', id] as const;

export const useGroceryLists = () => {
  return useQuery<GroceryList[], Error>({
    queryKey: GROCERY_LISTS_QUERY_KEY,
    queryFn: () => groceriesApi.getGroceryLists(),
  });
};

export const useGroceryList = (id: string) => {
  return useQuery<GroceryList, Error>({
    queryKey: groceryListDetailQueryKey(id),
    queryFn: () => groceriesApi.getGroceryListById(id),
    enabled: Boolean(id),
  });
};

export const useCreateGroceryList = () => {
  const queryClient = useQueryClient();

  return useMutation<
    GroceryList,
    Error,
    CreateGroceryListDto,
    { previousLists?: GroceryList[]; tempId: string }
  >({
    mutationFn: (dto) => groceriesApi.createGroceryList(dto),
    onMutate: async (dto) => {
      await queryClient.cancelQueries({ queryKey: GROCERY_LISTS_QUERY_KEY, exact: true });
      const previousLists = queryClient.getQueryData<GroceryList[]>(GROCERY_LISTS_QUERY_KEY);
      const tempId = `temp-list-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      const optimisticList: GroceryList = {
        id: tempId,
        name: dto.name,
        items: [],
        itemCount: 0,
        purchasedCount: 0,
        createdAt: new Date().toISOString(),
      };

      queryClient.setQueryData<GroceryList[]>(GROCERY_LISTS_QUERY_KEY, (prev) =>
        prev ? [optimisticList, ...prev] : [optimisticList]
      );

      return { previousLists, tempId };
    },
    onSuccess: (created, _vars, context) => {
      queryClient.setQueryData<GroceryList[]>(GROCERY_LISTS_QUERY_KEY, (prev) => {
        if (!prev) return [created];
        const withoutTemp = prev.filter((l) => l.id !== context?.tempId);
        const exists = withoutTemp.some((l) => l.id === created.id);
        return exists
          ? withoutTemp.map((l) => (l.id === created.id ? { ...l, ...created } : l))
          : [created, ...withoutTemp];
      });
      queryClient.setQueryData<GroceryList>(
        groceryListDetailQueryKey(created.id),
        created
      );
    },
    onError: (_err, _vars, context) => {
      if (context?.previousLists) {
        queryClient.setQueryData(GROCERY_LISTS_QUERY_KEY, context.previousLists);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: GROCERY_LISTS_QUERY_KEY, exact: true });
    },
  });
};

export const useUpdateGroceryList = () => {
  const queryClient = useQueryClient();

  return useMutation<
    GroceryList,
    Error,
    { id: string; dto: UpdateGroceryListDto },
    { previousLists?: GroceryList[]; previousDetail?: GroceryList }
  >({
    mutationFn: ({ id, dto }) => groceriesApi.updateGroceryList(id, dto),
    onMutate: async ({ id, dto }) => {
      const detailKey = groceryListDetailQueryKey(id);
      await Promise.all([
        queryClient.cancelQueries({ queryKey: GROCERY_LISTS_QUERY_KEY, exact: true }),
        queryClient.cancelQueries({ queryKey: detailKey }),
      ]);
      const previousLists = queryClient.getQueryData<GroceryList[]>(GROCERY_LISTS_QUERY_KEY);
      const previousDetail = queryClient.getQueryData<GroceryList>(detailKey);

      queryClient.setQueryData<GroceryList[]>(GROCERY_LISTS_QUERY_KEY, (prev) =>
        prev?.map((l) => (l.id === id ? { ...l, name: dto.name } : l))
      );
      if (previousDetail) {
        queryClient.setQueryData<GroceryList>(detailKey, {
          ...previousDetail,
          name: dto.name,
        });
      }

      return { previousLists, previousDetail };
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<GroceryList>(
        groceryListDetailQueryKey(updated.id),
        (prev) => (prev ? { ...prev, ...updated, items: updated.items ?? prev.items } : updated)
      );
    },
    onError: (_err, vars, context) => {
      if (context?.previousLists) {
        queryClient.setQueryData(GROCERY_LISTS_QUERY_KEY, context.previousLists);
      }
      if (context?.previousDetail) {
        queryClient.setQueryData(groceryListDetailQueryKey(vars.id), context.previousDetail);
      }
    },
    onSettled: (_data, _err, vars) => {
      queryClient.invalidateQueries({ queryKey: GROCERY_LISTS_QUERY_KEY, exact: true });
      queryClient.invalidateQueries({ queryKey: groceryListDetailQueryKey(vars.id) });
    },
  });
};

export const useDeleteGroceryList = () => {
  const queryClient = useQueryClient();

  return useMutation<
    void,
    Error,
    string,
    { previousLists?: GroceryList[] }
  >({
    mutationFn: (id) => groceriesApi.deleteGroceryList(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: GROCERY_LISTS_QUERY_KEY, exact: true });
      const previousLists = queryClient.getQueryData<GroceryList[]>(GROCERY_LISTS_QUERY_KEY);

      queryClient.setQueryData<GroceryList[]>(GROCERY_LISTS_QUERY_KEY, (prev) =>
        prev?.filter((l) => l.id !== id)
      );

      return { previousLists };
    },
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: groceryListDetailQueryKey(id) });
    },
    onError: (_err, _id, context) => {
      if (context?.previousLists) {
        queryClient.setQueryData(GROCERY_LISTS_QUERY_KEY, context.previousLists);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: GROCERY_LISTS_QUERY_KEY, exact: true });
    },
  });
};

export const useAddGroceryItem = (listId: string) => {
  const queryClient = useQueryClient();

  return useMutation<
    GroceryItem,
    Error,
    CreateGroceryItemDto,
    { previousList?: GroceryList; tempId: string }
  >({
    mutationFn: (dto) => groceriesApi.addGroceryItem(listId, dto),
    onMutate: async (dto) => {
      const detailKey = groceryListDetailQueryKey(listId);
      await queryClient.cancelQueries({ queryKey: detailKey });
      const previousList = queryClient.getQueryData<GroceryList>(detailKey);
      const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      const optimisticItem: GroceryItem = {
        id: tempId,
        name: dto.name,
        quantity: dto.quantity,
        isPurchased: false,
        groceryListId: listId,
        createdAt: new Date().toISOString(),
      };

      if (previousList) {
        queryClient.setQueryData<GroceryList>(detailKey, {
          ...previousList,
          items: [...(previousList.items ?? []), optimisticItem],
        });
      }

      return { previousList, tempId };
    },
    onSuccess: (created, _vars, context) => {
      queryClient.setQueryData<GroceryList>(
        groceryListDetailQueryKey(listId),
        (prev) => {
          if (!prev) return prev;
          const items = prev.items ?? [];
          const hasTemp = context?.tempId && items.some((i) => i.id === context.tempId);
          return {
            ...prev,
            items: hasTemp
              ? items.map((i) => (i.id === context.tempId ? created : i))
              : [...items, created],
          };
        }
      );
      queryClient.invalidateQueries({ queryKey: GROCERY_LISTS_QUERY_KEY });
    },
    onError: (_err, _vars, context) => {
      if (context?.previousList) {
        queryClient.setQueryData(groceryListDetailQueryKey(listId), context.previousList);
      }
    },
  });
};

export const useClearCheckedItems = (listId: string) => {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string[], { previousList?: GroceryList }>({
    mutationFn: async (itemIds) => {
      await Promise.all(itemIds.map((id) => groceriesApi.deleteGroceryItem(listId, id)));
    },
    onMutate: async (itemIds) => {
      const detailKey = groceryListDetailQueryKey(listId);
      await queryClient.cancelQueries({ queryKey: detailKey });
      const previousList = queryClient.getQueryData<GroceryList>(detailKey);
      const idSet = new Set(itemIds);

      if (previousList) {
        queryClient.setQueryData<GroceryList>(detailKey, {
          ...previousList,
          items: (previousList.items ?? []).filter((item) => !idSet.has(item.id)),
        });
      }

      return { previousList };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousList) {
        queryClient.setQueryData(groceryListDetailQueryKey(listId), context.previousList);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: groceryListDetailQueryKey(listId) });
      queryClient.invalidateQueries({ queryKey: GROCERY_LISTS_QUERY_KEY });
    },
  });
};

export const useUpdateGroceryItem = (listId: string) => {
  const queryClient = useQueryClient();

  return useMutation<
    GroceryItem,
    Error,
    { itemId: string; dto: UpdateGroceryItemDto },
    { previousList?: GroceryList }
  >({
    mutationFn: ({ itemId, dto }) => groceriesApi.updateGroceryItem(listId, itemId, dto),
    onMutate: async ({ itemId, dto }) => {
      const detailKey = groceryListDetailQueryKey(listId);
      await queryClient.cancelQueries({ queryKey: detailKey });
      const previousList = queryClient.getQueryData<GroceryList>(detailKey);

      if (previousList) {
        queryClient.setQueryData<GroceryList>(detailKey, {
          ...previousList,
          items: (previousList.items ?? []).map((item) =>
            item.id === itemId ? { ...item, ...dto } : item
          ),
        });
      }

      return { previousList };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousList) {
        queryClient.setQueryData(groceryListDetailQueryKey(listId), context.previousList);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: groceryListDetailQueryKey(listId) });
      queryClient.invalidateQueries({ queryKey: GROCERY_LISTS_QUERY_KEY });
    },
  });
};

export const useDeleteGroceryItem = (listId: string) => {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string, { previousList?: GroceryList }>({
    mutationFn: (itemId) => groceriesApi.deleteGroceryItem(listId, itemId),
    onMutate: async (itemId) => {
      const detailKey = groceryListDetailQueryKey(listId);
      await queryClient.cancelQueries({ queryKey: detailKey });
      const previousList = queryClient.getQueryData<GroceryList>(detailKey);

      if (previousList) {
        queryClient.setQueryData<GroceryList>(detailKey, {
          ...previousList,
          items: (previousList.items ?? []).filter((item) => item.id !== itemId),
        });
      }

      return { previousList };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousList) {
        queryClient.setQueryData(groceryListDetailQueryKey(listId), context.previousList);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: groceryListDetailQueryKey(listId) });
      queryClient.invalidateQueries({ queryKey: GROCERY_LISTS_QUERY_KEY });
    },
  });
};
