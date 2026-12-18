import { create } from 'zustand';

export type CollectionSortOrder = 'newest' | 'oldest';

export const ALL_FAVOURITES_COLLECTION_ID = '__all_favourites__';

export interface RecipeCollection {
  id: string;
  name: string;
  recipeIds: string[];
  createdAt: number;
}

export interface CollectionModalConfig {
  visible: boolean;
  mode: 'create' | 'edit';
  initialName: string;
  onSubmit: ((name: string) => void) | null;
}

export interface CollectionPickerConfig {
  visible: boolean;
  collectionId: string | null;
  collectionName: string;
}

export interface SaveToCollectionModalConfig {
  visible: boolean;
  recipeId: string | null;
  recipeTitle: string;
}

interface CollectionsUiState {
  sortOrder: CollectionSortOrder;
  collections: RecipeCollection[];
  modal: CollectionModalConfig;
  pickerModal: CollectionPickerConfig;
  saveModal: SaveToCollectionModalConfig;
  toggleSortOrder: () => void;
  createCollection: (name: string) => RecipeCollection;
  renameCollection: (id: string, name: string) => void;
  deleteCollection: (id: string) => void;
  addRecipeToCollection: (collectionId: string, recipeId: string) => void;
  removeRecipeFromCollection: (collectionId: string, recipeId: string) => void;
  openCollectionModal: (config: {
    mode: 'create' | 'edit';
    initialName?: string;
    onSubmit: (name: string) => void;
  }) => void;
  closeCollectionModal: () => void;
  openPickerModal: (collectionId: string, collectionName: string) => void;
  closePickerModal: () => void;
  openSaveModal: (recipeId: string, recipeTitle?: string) => void;
  closeSaveModal: () => void;
}

export const useCollectionsStore = create<CollectionsUiState>((set) => ({
  sortOrder: 'newest',
  collections: [],
  modal: {
    visible: false,
    mode: 'create',
    initialName: '',
    onSubmit: null,
  },
  pickerModal: {
    visible: false,
    collectionId: null,
    collectionName: '',
  },
  saveModal: {
    visible: false,
    recipeId: null,
    recipeTitle: '',
  },
  toggleSortOrder: () =>
    set((state) => ({
      sortOrder: state.sortOrder === 'newest' ? 'oldest' : 'newest',
    })),
  createCollection: (name) => {
    const newCollection: RecipeCollection = {
      id: `col-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim(),
      recipeIds: [],
      createdAt: Date.now(),
    };
    set((state) => ({
      collections: [newCollection, ...state.collections],
    }));
    return newCollection;
  },
  renameCollection: (id, name) =>
    set((state) => ({
      collections: state.collections.map((c) =>
        c.id === id ? { ...c, name: name.trim() || c.name } : c
      ),
    })),
  deleteCollection: (id) =>
    set((state) => ({
      collections: state.collections.filter((c) => c.id !== id),
    })),
  addRecipeToCollection: (collectionId, recipeId) =>
    set((state) => ({
      collections: state.collections.map((c) => {
        if (c.id !== collectionId) return c;
        if (c.recipeIds.includes(recipeId)) return c;
        return { ...c, recipeIds: [recipeId, ...c.recipeIds] };
      }),
    })),
  removeRecipeFromCollection: (collectionId, recipeId) =>
    set((state) => ({
      collections: state.collections.map((c) => {
        if (c.id !== collectionId) return c;
        return { ...c, recipeIds: c.recipeIds.filter((rid) => rid !== recipeId) };
      }),
    })),
  openCollectionModal: ({ mode, initialName = '', onSubmit }) =>
    set({
      modal: {
        visible: true,
        mode,
        initialName,
        onSubmit,
      },
    }),
  closeCollectionModal: () =>
    set((state) => ({
      modal: {
        ...state.modal,
        visible: false,
        onSubmit: null,
      },
    })),
  openPickerModal: (collectionId, collectionName) =>
    set({
      pickerModal: {
        visible: true,
        collectionId,
        collectionName,
      },
    }),
  closePickerModal: () =>
    set({
      pickerModal: {
        visible: false,
        collectionId: null,
        collectionName: '',
      },
    }),
  openSaveModal: (recipeId, recipeTitle = '') =>
    set({
      saveModal: {
        visible: true,
        recipeId,
        recipeTitle,
      },
    }),
  closeSaveModal: () =>
    set({
      saveModal: {
        visible: false,
        recipeId: null,
        recipeTitle: '',
      },
    }),
}));
