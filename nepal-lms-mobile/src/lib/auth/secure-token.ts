import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'nepal_lms_auth_token';

/**
 * Per CODING-STANDARDS.md's state-management rules: SecureStore is only
 * ever touched at cold start (hydrate), sign-in, and sign-out — never
 * per-request. The in-memory Zustand token is the source of truth for
 * request signing.
 */
export function getStoredToken(): Promise<string | null> {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export function setStoredToken(token: string): Promise<void> {
  return SecureStore.setItemAsync(TOKEN_KEY, token);
}

export function clearStoredToken(): Promise<void> {
  return SecureStore.deleteItemAsync(TOKEN_KEY);
}
