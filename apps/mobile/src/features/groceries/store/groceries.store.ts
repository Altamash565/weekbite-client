import { create } from 'zustand';

export interface GroceryListModalConfig {
  visible: boolean;
  mode: 'create' | 'edit';
  initialName: string;
  selectAllOnFocus: boolean;
  onSubmit: ((name: string) => void) | null;
}

export interface AddGroceryItemsModalConfig {
  visible: boolean;
  listId: string | null;
}

interface GroceriesUiState {
  modal: GroceryListModalConfig;
  addItemsModal: AddGroceryItemsModalConfig;
  openListModal: (config: {
    mode: 'create' | 'edit';
    initialName?: string;
    selectAllOnFocus?: boolean;
    onSubmit: (name: string) => void;
  }) => void;
  closeListModal: () => void;
  openAddItemsModal: (listId: string) => void;
  closeAddItemsModal: () => void;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatDefaultGroceryListName(date: Date = new Date()): string {
  const month = MONTH_NAMES[date.getMonth()] ?? 'Today';
  const day = date.getDate();
  return `${month} ${day} - Grocery List`;
}

export const useGroceriesStore = create<GroceriesUiState>((set) => ({
  modal: {
    visible: false,
    mode: 'create',
    initialName: '',
    selectAllOnFocus: true,
    onSubmit: null,
  },
  addItemsModal: {
    visible: false,
    listId: null,
  },
  openListModal: ({ mode, initialName, selectAllOnFocus = true, onSubmit }) =>
    set({
      modal: {
        visible: true,
        mode,
        initialName:
          initialName !== undefined
            ? initialName
            : mode === 'create'
              ? formatDefaultGroceryListName()
              : '',
        selectAllOnFocus,
        onSubmit,
      },
    }),
  closeListModal: () =>
    set((state) => ({
      modal: {
        ...state.modal,
        visible: false,
        onSubmit: null,
      },
    })),
  openAddItemsModal: (listId) =>
    set({
      addItemsModal: {
        visible: true,
        listId,
      },
    }),
  closeAddItemsModal: () =>
    set({
      addItemsModal: {
        visible: false,
        listId: null,
      },
    }),
}));
