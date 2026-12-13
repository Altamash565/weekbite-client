import React from 'react';
import { useRouter } from 'expo-router';
import { SignUpScreen } from '../../features/auth';

export default function SignUpRoute() {
  const router = useRouter();

  return (
    <SignUpScreen
      onNavigateToSignIn={() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(auth)/sign-in');
        }
      }}
    />
  );
}
