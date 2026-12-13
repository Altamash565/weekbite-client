import { Ionicons } from '@expo/vector-icons';
import { create } from 'zustand';

export interface ActionSheetRow {
  id: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  destructive?: boolean;
  onPress: () => void;
}

export interface ActionSheetSlotOption {
  id: string;
  label: string;
  active: boolean;
  onPress: () => void;
}

export type ActionSheetSection =
  | {
      type: 'rows';
      rows: ActionSheetRow[];
    }
  | {
      type: 'slots';
      title: string;
      options: ActionSheetSlotOption[];
    };

export interface ActionSheetPayload {
  title?: string;
  sections: ActionSheetSection[];
}

interface ActionSheetStoreState {
  visible: boolean;
  title?: string;
  sections: ActionSheetSection[];
  openSheet: (payload: ActionSheetPayload) => void;
  closeSheet: () => void;
}

export const useActionSheetStore = create<ActionSheetStoreState>((set) => ({
  visible: false,
  title: undefined,
  sections: [],
  openSheet: (payload) =>
    set({
      visible: true,
      title: payload.title,
      sections: payload.sections,
    }),
  closeSheet: () =>
    set({
      visible: false,
      title: undefined,
      sections: [],
    }),
}));

export const openActionSheet = (payload: ActionSheetPayload): void => {
  useActionSheetStore.getState().openSheet(payload);
};

export const closeActionSheet = (): void => {
  useActionSheetStore.getState().closeSheet();
};
