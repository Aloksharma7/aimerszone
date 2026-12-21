import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { AppText } from '@/components/ui/text';
import { showToast } from '@/components/ui/toast';
import type { NormalizedApiError } from '@/lib/api/contracts';
import { fetchCurrentUser } from '@/lib/auth/api';
import { useSessionStore } from '@/lib/auth/session-store';

/**
 * Fixes API-CONTRACT.md's "Known gap #2" for the `verify_email` branch.
 * There's no documented in-app "resend/complete verification" endpoint
 * (verification happens via an emailed link, same as the web app) — this
 * screen is intentionally minimal: it tells the user what to do and lets
 * them re-check status once they've clicked the email link, rather than
 * inventing a verification flow the backend doesn't expose.
 */
export default function VerifyEmailRequiredScreen() {
  const user = useSessionStore((state) => state.user);
  const applySessionInfo = useSessionStore((state) => state.applySessionInfo);
  const signOut = useSessionStore((state) => state.signOut);
  const [checking, setChecking] = useState(false);

  const onCheckAgain = async () => {
    setChecking(true);
    try {
      const response = await fetchCurrentUser();
      applySessionInfo(response.data);
      if (response.data.required_action === 'verify_email') {
        showToast('Still not verified — check your inbox for the link.', 'info');
      }
    } catch (error) {
      showToast((error as NormalizedApiError).message, 'danger');
    } finally {
      setChecking(false);
    }
  };

  return (
    <View className="flex-1 justify-center bg-background px-5">
      <AppText variant="heading-lg" className="mb-2">
        Verify your email
      </AppText>
      <AppText variant="body" className="mb-6 text-text-secondary">
        We sent a verification link to {user?.email ?? 'your email address'}. Open it, then come back and tap below.
      </AppText>
      <Button label="I've verified — check again" onPress={onCheckAgain} loading={checking} />
      <Button label="Sign out" onPress={signOut} variant="secondary" className="mt-3" />
    </View>
  );
}
