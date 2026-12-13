import React from 'react';
import { useRouter } from 'expo-router';
import { SignInScreen } from '../../features/auth';

export default function SignInRoute() {
  const router = useRouter();
  return <SignInScreen onNavigateToSignUp={() => router.push('/(auth)/sign-up')} />;
}
