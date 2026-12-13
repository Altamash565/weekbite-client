import { apiClient } from '../../../shared/api/api-client';
import {
  CreateMealPlanDto,
  GetMealPlansQuery,
  MealPlan,
  UpdateMealPlanDto,
} from '../types/meals.types';

function extractMealPlanFromResponse(response: unknown): MealPlan {
  if (!response || typeof response !== 'object') {
    throw new Error('Invalid server response');
  }

  const res = response as Record<string, unknown>;
  if (res.data && typeof res.data === 'object') {
    const dataObj = res.data as Record<string, unknown>;
    if (dataObj.mealPlan && typeof dataObj.mealPlan === 'object') {
      return dataObj.mealPlan as MealPlan;
    }
    if ('id' in dataObj && 'mealType' in dataObj) {
      return dataObj as unknown as MealPlan;
    }
  }

  if (res.mealPlan && typeof res.mealPlan === 'object') {
    return res.mealPlan as MealPlan;
  }

  if ('id' in res && 'mealType' in res) {
    return res as unknown as MealPlan;
  }

  throw new Error('Meal plan not found in server response');
}

function extractMealPlansArray(response: unknown): MealPlan[] {
  if (!response || typeof response !== 'object') return [];

  const res = response as Record<string, unknown>;
  if (Array.isArray(res.data)) {
    return res.data as MealPlan[];
  }

  if (res.data && typeof res.data === 'object') {
    const dataObj = res.data as Record<string, unknown>;
    const nested = dataObj.mealPlans || dataObj.items || dataObj.plans || dataObj.data;
    if (Array.isArray(nested)) {
      return nested as MealPlan[];
    }
  }

  if (Array.isArray(res.mealPlans)) {
    return res.mealPlans as MealPlan[];
  }

  return [];
}

export const mealsApi = {
  getMealPlans: async (query?: GetMealPlansQuery): Promise<MealPlan[]> => {
    const params = new URLSearchParams();
    if (query?.page) params.append('page', String(query.page));
    if (query?.limit) params.append('limit', String(query.limit));
    if (query?.startDate) params.append('startDate', query.startDate);
    if (query?.endDate) params.append('endDate', query.endDate);

    const qs = params.toString();
    const endpoint = `/meal-plans${qs ? `?${qs}` : ''}`;
    const response = await apiClient.get<unknown>(endpoint);
    return extractMealPlansArray(response);
  },

  getMealPlanById: async (id: string): Promise<MealPlan> => {
    const response = await apiClient.get<unknown>(`/meal-plans/${id}`);
    return extractMealPlanFromResponse(response);
  },

  createMealPlan: async (dto: CreateMealPlanDto): Promise<MealPlan> => {
    const response = await apiClient.post<unknown>('/meal-plans', dto);
    return extractMealPlanFromResponse(response);
  },

  updateMealPlan: async (id: string, dto: UpdateMealPlanDto): Promise<MealPlan> => {
    const response = await apiClient.patch<unknown>(`/meal-plans/${id}`, dto);
    return extractMealPlanFromResponse(response);
  },

  deleteMealPlan: async (id: string): Promise<void> => {
    await apiClient.delete(`/meal-plans/${id}`);
  },
};
