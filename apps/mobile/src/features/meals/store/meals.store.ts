import { create } from 'zustand';
import { MealType } from '../types/meals.types';

export type MealPlanSortOrder = 'newest' | 'oldest';
export type MealTypeSelection = MealType | 'ANY';

export interface CustomMealPlanWeek {
  weekStartIso: string; // Sunday YYYY-MM-DD
  title: string;
  createdAt: number;
}

export interface MealPlanModalConfig {
  visible: boolean;
  mode: 'create' | 'edit';
  initialTitle: string;
  onSubmit: ((title: string) => void) | null;
}

export interface MealTypeSheetConfig {
  visible: boolean;
  onSelect: ((selection: MealTypeSelection) => void) | null;
}

export interface MealPickerConfig {
  visible: boolean;
  initialMealType: MealType;
  mode: 'add' | 'replace';
  showSlotSelector: boolean;
  isSubmitting: boolean;
  onSelectRecipes: ((recipeIds: string[], mealType: MealType) => void) | null;
  onNavigateToCreateRecipe: (() => void) | null;
}

interface MealsUiState {
  sortOrder: MealPlanSortOrder;
  customPlans: Record<string, CustomMealPlanWeek>;
  modal: MealPlanModalConfig;
  mealTypeSheet: MealTypeSheetConfig;
  mealPicker: MealPickerConfig;
  toggleSortOrder: () => void;
  upsertPlanMeta: (weekStartIso: string, title: string) => void;
  renamePlanMeta: (weekStartIso: string, title: string) => void;
  removePlanMeta: (weekStartIso: string) => void;
  openPlanModal: (config: {
    mode: 'create' | 'edit';
    initialTitle?: string;
    onSubmit: (title: string) => void;
  }) => void;
  closePlanModal: () => void;
  openMealTypeSheet: (onSelect: (selection: MealTypeSelection) => void) => void;
  closeMealTypeSheet: () => void;
  openMealPicker: (config: {
    initialMealType: MealType;
    mode: 'add' | 'replace';
    showSlotSelector?: boolean;
    onSelectRecipes: (recipeIds: string[], mealType: MealType) => void;
    onNavigateToCreateRecipe?: () => void;
  }) => void;
  setMealPickerSubmitting: (isSubmitting: boolean) => void;
  closeMealPicker: () => void;
}

export const useMealsStore = create<MealsUiState>((set) => ({
  sortOrder: 'newest',
  customPlans: {},
  modal: {
    visible: false,
    mode: 'create',
    initialTitle: '',
    onSubmit: null,
  },
  mealTypeSheet: {
    visible: false,
    onSelect: null,
  },
  mealPicker: {
    visible: false,
    initialMealType: 'DINNER',
    mode: 'add',
    showSlotSelector: false,
    isSubmitting: false,
    onSelectRecipes: null,
    onNavigateToCreateRecipe: null,
  },
  toggleSortOrder: () =>
    set((state) => ({
      sortOrder: state.sortOrder === 'newest' ? 'oldest' : 'newest',
    })),
  upsertPlanMeta: (weekStartIso, title) =>
    set((state) => ({
      customPlans: {
        ...state.customPlans,
        [weekStartIso]: {
          weekStartIso,
          title: title.trim() || 'My meal plan',
          createdAt: state.customPlans[weekStartIso]?.createdAt ?? Date.now(),
        },
      },
    })),
  renamePlanMeta: (weekStartIso, title) =>
    set((state) => ({
      customPlans: {
        ...state.customPlans,
        [weekStartIso]: {
          weekStartIso,
          title: title.trim() || 'My meal plan',
          createdAt: state.customPlans[weekStartIso]?.createdAt ?? Date.now(),
        },
      },
    })),
  removePlanMeta: (weekStartIso) =>
    set((state) => {
      const next = { ...state.customPlans };
      delete next[weekStartIso];
      return { customPlans: next };
    }),
  openPlanModal: ({ mode, initialTitle = '', onSubmit }) =>
    set({
      modal: {
        visible: true,
        mode,
        initialTitle,
        onSubmit,
      },
    }),
  closePlanModal: () =>
    set((state) => ({
      modal: {
        ...state.modal,
        visible: false,
        onSubmit: null,
      },
    })),
  openMealTypeSheet: (onSelect) =>
    set({
      mealTypeSheet: {
        visible: true,
        onSelect,
      },
    }),
  closeMealTypeSheet: () =>
    set({
      mealTypeSheet: {
        visible: false,
        onSelect: null,
      },
    }),
  openMealPicker: ({
    initialMealType,
    mode,
    showSlotSelector = false,
    onSelectRecipes,
    onNavigateToCreateRecipe,
  }) =>
    set({
      mealPicker: {
        visible: true,
        initialMealType,
        mode,
        showSlotSelector,
        isSubmitting: false,
        onSelectRecipes,
        onNavigateToCreateRecipe: onNavigateToCreateRecipe ?? null,
      },
    }),
  setMealPickerSubmitting: (isSubmitting) =>
    set((state) => ({
      mealPicker: {
        ...state.mealPicker,
        isSubmitting,
      },
    })),
  closeMealPicker: () =>
    set((state) => ({
      mealPicker: {
        ...state.mealPicker,
        visible: false,
        isSubmitting: false,
        onSelectRecipes: null,
        onNavigateToCreateRecipe: null,
      },
    })),
}));
