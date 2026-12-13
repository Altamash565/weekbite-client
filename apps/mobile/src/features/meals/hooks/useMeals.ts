import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { mealsApi } from '../api/meals.api';
import {
  CreateMealPlanDto,
  GetMealPlansQuery,
  MealPlan,
  UpdateMealPlanDto,
} from '../types/meals.types';
import { toast } from '../../../shared/services/toast';

export const MEAL_PLANS_QUERY_KEY = 'meal-plans';

export function useMealPlans(query?: GetMealPlansQuery) {
  return useQuery<MealPlan[], Error>({
    queryKey: [MEAL_PLANS_QUERY_KEY, query],
    queryFn: () => mealsApi.getMealPlans(query),
    staleTime: 1000 * 60 * 3,
  });
}

export function useCreateMealPlan() {
  const queryClient = useQueryClient();

  return useMutation<MealPlan, Error, CreateMealPlanDto>({
    mutationFn: (dto) => mealsApi.createMealPlan(dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [MEAL_PLANS_QUERY_KEY] });
      toast.success('Meal Planned', 'Added to your weekly schedule.');
    },
    onError: (err) => {
      toast.error('Could Not Plan Meal', err.message || 'Please try again.');
    },
  });
}

export function useCreateMealPlansBatch() {
  const queryClient = useQueryClient();

  return useMutation<MealPlan[], Error, CreateMealPlanDto[]>({
    mutationFn: (dtos) => Promise.all(dtos.map((dto) => mealsApi.createMealPlan(dto))),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: [MEAL_PLANS_QUERY_KEY] });
      const count = created.length;
      toast.success(
        'Meal Planned',
        count === 1
          ? 'Added 1 recipe to your schedule.'
          : `Added ${count} recipes to your schedule.`
      );
    },
    onError: (err) => {
      queryClient.invalidateQueries({ queryKey: [MEAL_PLANS_QUERY_KEY] });
      toast.error('Could Not Plan Meal', err.message || 'Please try again.');
    },
  });
}

export function useUpdateMealPlan() {
  const queryClient = useQueryClient();

  return useMutation<MealPlan, Error, { id: string; data: UpdateMealPlanDto }>({
    mutationFn: ({ id, data }) => mealsApi.updateMealPlan(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [MEAL_PLANS_QUERY_KEY] });
      toast.success('Meal Updated', 'Your meal plan has been updated.');
    },
    onError: (err) => {
      toast.error('Update Failed', err.message || 'Could not update meal plan.');
    },
  });
}

export function useDeleteMealPlan() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: (id) => mealsApi.deleteMealPlan(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [MEAL_PLANS_QUERY_KEY] });
      toast.success('Meal Removed', 'Removed from your weekly schedule.');
    },
    onError: (err) => {
      toast.error('Remove Failed', err.message || 'Could not remove planned meal.');
    },
  });
}
