import { z } from 'zod';

export type MealType = 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACK';

export const mealTypeSchema = z.enum(['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK']);

export const createMealPlanSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  mealType: mealTypeSchema,
  recipeId: z.string().min(1, 'Please select a recipe'),
});

export interface MealPlanRecipeSummary {
  id: string;
  title: string;
  description?: string | null;
  image?: string | null;
  prepTime: number;
  cookTime: number;
  servings: number;
  category: string;
}

export interface MealPlan {
  id: string;
  userId?: string;
  date: string; // Normalized YYYY-MM-DD or ISO string
  mealType: MealType;
  recipeId: string;
  recipe?: MealPlanRecipeSummary | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateMealPlanDto {
  date: string;
  mealType: MealType;
  recipeId: string;
}

export interface UpdateMealPlanDto {
  date?: string;
  mealType?: MealType;
  recipeId?: string;
}

export interface GetMealPlansQuery {
  page?: number;
  limit?: number;
  startDate?: string;
  endDate?: string;
}

export interface MealSlotConfig {
  type: MealType;
  label: string;
  emptyHint: string;
}

export const MEAL_SLOTS: MealSlotConfig[] = [
  { type: 'BREAKFAST', label: 'Breakfast', emptyHint: 'Start your morning mindfully' },
  { type: 'LUNCH', label: 'Lunch', emptyHint: 'Midday fuel & balance' },
  { type: 'DINNER', label: 'Dinner', emptyHint: 'Evening main dish' },
  { type: 'SNACK', label: 'Snack', emptyHint: 'Light bites between meals' },
];
