export interface GroceryItem {
  id: string;
  name: string;
  quantity: string;
  isPurchased: boolean;
  groceryListId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface GroceryList {
  id: string;
  name: string;
  items?: GroceryItem[];
  itemCount?: number;
  purchasedCount?: number;
  _count?: {
    items?: number;
  };
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateGroceryListDto {
  name: string;
}

export interface UpdateGroceryListDto {
  name: string;
}

export interface CreateGroceryItemDto {
  name: string;
  quantity: string;
}

export interface UpdateGroceryItemDto {
  name?: string;
  quantity?: string;
  isPurchased?: boolean;
}
