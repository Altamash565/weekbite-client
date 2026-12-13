import { create } from 'zustand';

export type MealPlanSortOrder = 'newest' | 'oldest';

export interface CustomMealPlanWeek {
  weekStartIso: string; // Sunday YYYY-MM-DD
  title: string;
  createdAt: number;
}

interface MealsUiState {
  sortOrder: MealPlanSortOrder;
  customPlans: Record<string, CustomMealPlanWeek>;
  toggleSortOrder: () => void;
  upsertPlanMeta: (weekStartIso: string, title: string) => void;
  renamePlanMeta: (weekStartIso: string, title: string) => void;
  removePlanMeta: (weekStartIso: string) => void;
}

export const useMealsStore = create<MealsUiState>((set) => ({
  sortOrder: 'newest',
  customPlans: {},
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
}));
