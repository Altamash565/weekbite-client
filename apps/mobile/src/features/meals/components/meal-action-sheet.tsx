import React, { useEffect } from 'react';
import { MEAL_SLOTS, MealPlan, MealType } from '../types/meals.types';
import { openActionSheet } from '../../../shared/services/action-sheet';

interface MealActionSheetProps {
  mealPlan: MealPlan | null;
  recipeTitle?: string;
  onClose: () => void;
  onViewRecipe: (recipeId: string) => void;
  onChangeRecipe: (mealPlan: MealPlan) => void;
  onMoveMealType: (mealPlan: MealPlan, nextType: MealType) => void;
  onDelete: (mealPlan: MealPlan) => void;
}

/**
 * Compatibility wrapper delegating meal item actions to the root BlurredActionSheetHost.
 */
export const MealActionSheet: React.FC<MealActionSheetProps> = ({
  mealPlan,
  recipeTitle,
  onClose,
  onViewRecipe,
  onChangeRecipe,
  onMoveMealType,
  onDelete,
}) => {
  useEffect(() => {
    if (!mealPlan) return;

    openActionSheet({
      title: recipeTitle,
      sections: [
        {
          type: 'rows',
          rows: [
            {
              id: 'view',
              label: 'View Recipe',
              icon: 'book-outline',
              onPress: () => onViewRecipe(mealPlan.recipeId),
            },
            {
              id: 'change',
              label: 'Change Recipe',
              icon: 'swap-horizontal-outline',
              onPress: () => onChangeRecipe(mealPlan),
            },
          ],
        },
        {
          type: 'slots',
          title: 'Move to Meal Slot',
          options: MEAL_SLOTS.map((slot) => ({
            id: slot.type,
            label: slot.label,
            active: mealPlan.mealType === slot.type,
            onPress: () => onMoveMealType(mealPlan, slot.type),
          })),
        },
        {
          type: 'rows',
          rows: [
            {
              id: 'remove',
              label: 'Remove from Day',
              icon: 'trash-outline',
              destructive: true,
              onPress: () => onDelete(mealPlan),
            },
          ],
        },
      ],
    });

    onClose();
  }, [mealPlan, recipeTitle, onClose, onViewRecipe, onChangeRecipe, onMoveMealType, onDelete]);

  return null;
};
