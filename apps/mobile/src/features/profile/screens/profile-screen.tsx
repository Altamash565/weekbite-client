import React from 'react';
import {
  Alert,
  Image,
  Linking,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Constants from 'expo-constants';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useCurrentUser, useLogout } from '../../auth';
import { ThemeMode, useProfileStore } from '../store/profile.store';
import { colors, fonts } from '../../../shared/theme/tokens';
import { toast } from '../../../shared/services/toast';

const SUPPORT_EMAIL = 'support@weekbite.app';
const HELP_CENTER_URL = 'https://weekbite.app/help';
const TERMS_URL = 'https://weekbite.app/terms';
const PRIVACY_URL = 'https://weekbite.app/privacy';

const THEME_OPTIONS: Array<{
  mode: ThemeMode;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  { mode: 'light', label: 'Light', icon: 'sunny-outline' },
  { mode: 'dark', label: 'Dark', icon: 'moon-outline' },
  { mode: 'system', label: 'System', icon: 'desktop-outline' },
];

function formatJoinedDate(iso?: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return `Created: ${date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })}`;
}

interface SettingsRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  trailingIcon: 'external' | 'chevron';
  onPress: () => void;
  disabled?: boolean;
  isLast?: boolean;
}

const SettingsRow: React.FC<SettingsRowProps> = ({
  icon,
  title,
  subtitle,
  trailingIcon,
  onPress,
  disabled = false,
  isLast = false,
}) => {
  return (
    <>
      <TouchableOpacity
        activeOpacity={0.65}
        disabled={disabled}
        onPress={onPress}
        className={`flex-row items-center px-4 py-3.5 min-h-[56px] ${
          disabled ? 'opacity-55' : ''
        }`}
      >
        <View className="w-7 items-center justify-center mr-3">
          <Ionicons name={icon} size={21} color={colors.textPrimary} />
        </View>

        <View className="flex-1 pr-3">
          <Text
            style={{ fontFamily: fonts.semiBold }}
            className="text-[15.5px] text-text-primary"
            numberOfLines={1}
          >
            {title}
          </Text>
          {Boolean(subtitle) && (
            <Text
              style={{ fontFamily: fonts.regular }}
              className="text-[13px] text-text-secondary mt-0.5"
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          )}
        </View>

        <Ionicons
          name={trailingIcon === 'external' ? 'open-outline' : 'chevron-forward'}
          size={trailingIcon === 'external' ? 19 : 18}
          color={colors.textSecondary}
        />
      </TouchableOpacity>
      {!isLast && <View className="h-[1px] bg-border mx-4" />}
    </>
  );
};

export const ProfileScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { data: user } = useCurrentUser();
  const logoutMutation = useLogout();

  const themeMode = useProfileStore((s) => s.themeMode);
  const setThemeMode = useProfileStore((s) => s.setThemeMode);

  const displayName = user?.name || user?.email?.split('@')[0] || 'User';
  const userEmail = user?.email || 'No email registered';
  const initial = (user?.name || user?.email || 'W').charAt(0).toUpperCase();
  const joinedLabel = formatJoinedDate(user?.createdAt) ?? displayName;
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  const openExternalUrl = async (url: string, fallbackLabel: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        toast.info(fallbackLabel, 'This page will be available soon.');
      }
    } catch {
      toast.info(fallbackLabel, 'This page will be available soon.');
    }
  };

  const handleSelectTheme = (mode: ThemeMode) => {
    setThemeMode(mode);
    if (mode !== 'light') {
      toast.info(
        `${mode === 'dark' ? 'Dark' : 'System'} theme selected`,
        'Full dark mode styling is coming soon.'
      );
    }
  };

  const handleChangeEmail = () => {
    toast.info('Change email', 'Email updates will be available soon.');
  };

  const handleChangePassword = () => {
    toast.info('Change password', 'Password updates will be available soon.');
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete account?',
      'This will permanently remove your WeekBite account and data. Contact support@weekbite.app for assistance.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Contact Support',
          style: 'destructive',
          onPress: () => {
            void openExternalUrl(`mailto:${SUPPORT_EMAIL}?subject=Account%20Deletion%20Request`, 'Support');
          },
        },
      ]
    );
  };

  const handleSignOut = () => {
    Alert.alert('Sign out', 'Are you sure you want to sign out of WeekBite?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () => {
          logoutMutation.mutate(undefined, {
            onSuccess: () => {
              toast.success('Signed out', 'You have been safely signed out.');
            },
            onError: (err) => {
              toast.error('Sign out failed', err.message || 'Could not sign out.');
            },
          });
        },
      },
    ]);
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <StatusBar style="dark" />

      {/* Header matching Cookbook, Meal Plans, Lists & Favourites */}
      <View className="px-5 pt-3 pb-2.5 border-b border-border/60 bg-surface">
        <Text
          style={{ fontFamily: fonts.bold }}
          className="text-2xl text-text-primary tracking-tight"
        >
          Profile
        </Text>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingTop: 18,
          paddingBottom: 32,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* User Summary Card */}
        <View className="flex-row items-center bg-surface rounded-2xl border border-border px-4 py-4 mb-6">
          <View className="w-12 h-12 rounded-full bg-primary-dark overflow-hidden items-center justify-center mr-3.5">
            {user?.avatar ? (
              <Image
                source={{ uri: user.avatar }}
                className="w-full h-full"
                resizeMode="cover"
              />
            ) : (
              <Text
                style={{
                  fontFamily: fonts.bold,
                  fontSize: 20,
                  lineHeight: 24,
                  textAlign: 'center',
                  textAlignVertical: 'center',
                  includeFontPadding: false,
                }}
                className="text-white"
              >
                {initial}
              </Text>
            )}
          </View>

          <View className="flex-1">
            <Text
              style={{ fontFamily: fonts.bold }}
              className="text-[15.5px] text-text-primary"
              numberOfLines={1}
            >
              {userEmail}
            </Text>
            <Text
              style={{ fontFamily: fonts.regular }}
              className="text-[13px] text-text-secondary mt-0.5"
              numberOfLines={1}
            >
              {joinedLabel}
            </Text>
          </View>
        </View>

        {/* Theme Section */}
        <Text
          style={{ fontFamily: fonts.semiBold }}
          className="text-[14px] text-text-secondary mb-2.5 ml-1"
        >
          Theme
        </Text>
        <View className="flex-row bg-surface rounded-2xl border border-border overflow-hidden mb-6">
          {THEME_OPTIONS.map((option, index) => {
            const isActive = themeMode === option.mode;
            const isLast = index === THEME_OPTIONS.length - 1;

            return (
              <React.Fragment key={option.mode}>
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => handleSelectTheme(option.mode)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  className={`flex-1 flex-row items-center justify-center h-[48px] px-2 ${
                    isActive ? 'bg-surface-low' : 'bg-surface'
                  }`}
                >
                  <Ionicons
                    name={option.icon}
                    size={17}
                    color={colors.textPrimary}
                  />
                  <Text
                    style={{
                      fontFamily: isActive ? fonts.bold : fonts.semiBold,
                    }}
                    className="text-[14px] text-text-primary ml-1.5"
                    numberOfLines={1}
                  >
                    {option.label}
                  </Text>
                </TouchableOpacity>
                {!isLast && <View className="w-[1px] bg-border" />}
              </React.Fragment>
            );
          })}
        </View>

        {/* Need help? Section */}
        <Text
          style={{ fontFamily: fonts.semiBold }}
          className="text-[14px] text-text-secondary mb-2.5 ml-1"
        >
          Need help?
        </Text>
        <View className="bg-surface rounded-2xl border border-border overflow-hidden mb-6">
          <SettingsRow
            icon="information-circle-outline"
            title="Help Center"
            trailingIcon="external"
            onPress={() => {
              void openExternalUrl(HELP_CENTER_URL, 'Help Center');
            }}
          />
          <SettingsRow
            icon="mail-outline"
            title="Support"
            subtitle={SUPPORT_EMAIL}
            trailingIcon="external"
            isLast
            onPress={() => {
              void openExternalUrl(`mailto:${SUPPORT_EMAIL}`, 'Support');
            }}
          />
        </View>

        {/* Policies Section */}
        <Text
          style={{ fontFamily: fonts.semiBold }}
          className="text-[14px] text-text-secondary mb-2.5 ml-1"
        >
          Policies
        </Text>
        <View className="bg-surface rounded-2xl border border-border overflow-hidden mb-6">
          <SettingsRow
            icon="document-text-outline"
            title="Terms of use"
            trailingIcon="external"
            onPress={() => {
              void openExternalUrl(TERMS_URL, 'Terms of use');
            }}
          />
          <SettingsRow
            icon="shield-checkmark-outline"
            title="Privacy policy"
            trailingIcon="external"
            isLast
            onPress={() => {
              void openExternalUrl(PRIVACY_URL, 'Privacy policy');
            }}
          />
        </View>

        {/* Account Section */}
        <Text
          style={{ fontFamily: fonts.semiBold }}
          className="text-[14px] text-text-secondary mb-2.5 ml-1"
        >
          Account
        </Text>
        <View className="bg-surface rounded-2xl border border-border overflow-hidden mb-6">
          <SettingsRow
            icon="mail-outline"
            title="Change email"
            subtitle={userEmail}
            trailingIcon="chevron"
            onPress={handleChangeEmail}
          />
          <SettingsRow
            icon="lock-closed-outline"
            title="Change password"
            trailingIcon="chevron"
            onPress={handleChangePassword}
          />
          <SettingsRow
            icon="trash-outline"
            title="Delete account"
            trailingIcon="chevron"
            onPress={handleDeleteAccount}
          />
          <SettingsRow
            icon="log-out-outline"
            title={logoutMutation.isPending ? 'Signing out...' : 'Sign out'}
            trailingIcon="chevron"
            disabled={logoutMutation.isPending}
            isLast
            onPress={handleSignOut}
          />
        </View>

        {/* App Version */}
        <Text
          style={{ fontFamily: fonts.medium }}
          className="text-[13px] text-text-secondary text-center"
        >
          Version {appVersion}
        </Text>
      </ScrollView>
    </View>
  );
};
