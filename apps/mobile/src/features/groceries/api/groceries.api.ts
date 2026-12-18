import { apiClient } from '../../../shared/api/api-client';
import {
  CreateGroceryItemDto,
  CreateGroceryListDto,
  GroceryItem,
  GroceryList,
  UpdateGroceryItemDto,
  UpdateGroceryListDto,
} from '../types/groceries.types';

function extractGroceryList(response: unknown, fallbackName?: string): GroceryList {
  if (!response || typeof response !== 'object') {
    throw new Error('Invalid server response');
  }

  const res = response as Record<string, unknown>;
  const dataObj =
    res.data && typeof res.data === 'object' && !Array.isArray(res.data)
      ? (res.data as Record<string, unknown>)
      : null;

  const candidates: Array<unknown> = [
    dataObj?.groceryList,
    dataObj?.list,
    dataObj?.data,
    dataObj,
    res.groceryList,
    res.list,
    res,
  ];

  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) continue;
    const obj = candidate as Record<string, unknown>;
    const rawId = obj.id ?? obj.groceryListId ?? obj._id;
    if (typeof rawId === 'string' || typeof rawId === 'number') {
      const rawName = obj.name ?? obj.title ?? fallbackName;
      return {
        ...(obj as unknown as GroceryList),
        id: String(rawId),
        name: typeof rawName === 'string' && rawName.trim() ? rawName : fallbackName ?? 'Grocery List',
      };
    }
  }

  throw new Error('Grocery list not found in server response');
}

function extractGroceryListsArray(response: unknown): GroceryList[] {
  if (!response || typeof response !== 'object') return [];

  if (Array.isArray(response)) {
    return response as GroceryList[];
  }

  const res = response as Record<string, unknown>;
  if (Array.isArray(res.data)) {
    return res.data as GroceryList[];
  }

  if (res.data && typeof res.data === 'object') {
    const dataObj = res.data as Record<string, unknown>;
    const nested = dataObj.groceryLists || dataObj.lists || dataObj.items || dataObj.data;
    if (Array.isArray(nested)) {
      return nested as GroceryList[];
    }
  }

  if (Array.isArray(res.groceryLists)) {
    return res.groceryLists as GroceryList[];
  }

  return [];
}

function extractGroceryItem(response: unknown): GroceryItem {
  if (!response || typeof response !== 'object') {
    throw new Error('Invalid server response');
  }

  const res = response as Record<string, unknown>;
  if (res.data && typeof res.data === 'object') {
    const dataObj = res.data as Record<string, unknown>;
    if (dataObj.groceryItem && typeof dataObj.groceryItem === 'object') {
      return dataObj.groceryItem as GroceryItem;
    }
    if (dataObj.item && typeof dataObj.item === 'object') {
      return dataObj.item as GroceryItem;
    }
    if ('id' in dataObj && 'name' in dataObj) {
      return dataObj as unknown as GroceryItem;
    }
  }

  if (res.groceryItem && typeof res.groceryItem === 'object') {
    return res.groceryItem as GroceryItem;
  }

  if (res.item && typeof res.item === 'object') {
    return res.item as GroceryItem;
  }

  if ('id' in res && 'name' in res) {
    return res as unknown as GroceryItem;
  }

  throw new Error('Grocery item not found in server response');
}

function extractGroceryItemsArray(response: unknown): GroceryItem[] {
  if (!response || typeof response !== 'object') return [];

  if (Array.isArray(response)) {
    return response as GroceryItem[];
  }

  const res = response as Record<string, unknown>;
  if (Array.isArray(res.data)) {
    return res.data as GroceryItem[];
  }

  if (res.data && typeof res.data === 'object') {
    const dataObj = res.data as Record<string, unknown>;
    const nested = dataObj.items || dataObj.groceryItems || dataObj.data;
    if (Array.isArray(nested)) {
      return nested as GroceryItem[];
    }
  }

  if (Array.isArray(res.items)) {
    return res.items as GroceryItem[];
  }

  return [];
}

export const groceriesApi = {
  getGroceryLists: async (): Promise<GroceryList[]> => {
    const response = await apiClient.get<unknown>('/grocery-lists');
    return extractGroceryListsArray(response);
  },

  getGroceryListById: async (id: string): Promise<GroceryList> => {
    const response = await apiClient.get<unknown>(`/grocery-lists/${id}`);
    return extractGroceryList(response);
  },

  createGroceryList: async (dto: CreateGroceryListDto): Promise<GroceryList> => {
    const response = await apiClient.post<unknown>('/grocery-lists', dto);
    return extractGroceryList(response, dto.name);
  },

  updateGroceryList: async (id: string, dto: UpdateGroceryListDto): Promise<GroceryList> => {
    const response = await apiClient.patch<unknown>(`/grocery-lists/${id}`, dto);
    return extractGroceryList(response, dto.name);
  },

  deleteGroceryList: async (id: string): Promise<void> => {
    await apiClient.delete(`/grocery-lists/${id}`);
  },

  getGroceryItems: async (listId: string): Promise<GroceryItem[]> => {
    const response = await apiClient.get<unknown>(`/grocery-lists/${listId}/items`);
    return extractGroceryItemsArray(response);
  },

  addGroceryItem: async (listId: string, dto: CreateGroceryItemDto): Promise<GroceryItem> => {
    const response = await apiClient.post<unknown>(`/grocery-lists/${listId}/items`, dto);
    return extractGroceryItem(response);
  },

  updateGroceryItem: async (
    listId: string,
    itemId: string,
    dto: UpdateGroceryItemDto
  ): Promise<GroceryItem> => {
    const response = await apiClient.patch<unknown>(
      `/grocery-lists/${listId}/items/${itemId}`,
      dto
    );
    return extractGroceryItem(response);
  },

  deleteGroceryItem: async (listId: string, itemId: string): Promise<void> => {
    await apiClient.delete(`/grocery-lists/${listId}/items/${itemId}`);
  },
};
