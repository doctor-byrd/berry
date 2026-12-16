import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as AuthSession from 'expo-auth-session';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import {
  ProvisioningState,
  SdkError,
  UserProfile,
} from '@project/platform-sdk';
import {
  platform,
  queryClient,
  subscribeSessionExpired,
  tokenStorage,
} from '../../lib/api';

// Completes pending auth browser sessions on Web & iOS
WebBrowser.maybeCompleteAuthSession();

export type AuthPhase =
  | 'initializing'
  | 'unauthenticated'
  | 'provisioning'
  | 'authenticated';

export interface SignInOptions {
  prompt?: 'login' | 'consent';
  screenHint?: 'login' | 'signup';
}  

export interface AuthContextValue {
  phase: AuthPhase;
  user: UserProfile | null;
  scopes: string[];
  provisioning: ProvisioningState | null;
  isSigningIn: boolean;
  authError: string | null;
  signIn: (opts?: SignInOptions | 'login' | 'consent') => Promise<void>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
  refreshProvisioning: () => Promise<ProvisioningState | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function generateCodeChallenge(verifier: string): Promise<string> {
  const digest = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    verifier,
    { encoding: Crypto.CryptoEncoding.BASE64 },
  );
  return digest.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Generates an RFC 7636 compliant 43-character base64url PKCE code_verifier.
 */
async function generateCodeVerifier(): Promise<string> {
  const bytes = await Crypto.getRandomBytesAsync(32);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');

  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Extracts `code` and `state` query params from the OAuth redirect URL.
 */
function parseCallbackParams(url: string): {
  code: string | null;
  state: string | null;
  error: string | null;
} {
  try {
    const parsed = new URL(url);
    return {
      code: parsed.searchParams.get('code'),
      state: parsed.searchParams.get('state'),
      error:
        parsed.searchParams.get('error_description') ??
        parsed.searchParams.get('error'),
    };
  } catch {
    return { code: null, state: null, error: 'Invalid callback URL' };
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [phase, setPhase] = useState<AuthPhase>('initializing');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [scopes, setScopes] = useState<string[]>([]);
  const [provisioning, setProvisioning] = useState<ProvisioningState | null>(
    null,
  );
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearAuthState = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    setUser(null);
    setScopes([]);
    setProvisioning(null);
    setPhase('unauthenticated');
    queryClient.clear();
  }, []);

  const refreshProvisioning =
    useCallback(async (): Promise<ProvisioningState | null> => {
      try {
        const state = await platform.identity.provisioningStatus();
        setProvisioning(state);

        const allReady =
          state.status === 'active' ||
          (state.features.finance === 'ready' &&
            state.features.commerce === 'ready' &&
            state.features.social === 'ready' &&
            state.features.communications === 'ready');

        if (allReady) {
          const summary = await platform.identity.session();
          setUser(summary.profile);
          setScopes(summary.scopes);
          setPhase('authenticated');
        }
        return state;
      } catch {
        return null;
      }
    }, []);

  const refreshSession = useCallback(async () => {
    const stored = await tokenStorage.getTokens();
    if (!stored?.accessToken) {
      clearAuthState();
      return;
    }

    try {
      const summary = await platform.identity.session();
      setUser(summary.profile);
      setScopes(summary.scopes);

      if (summary.profile.status === 'provisioning') {
        setPhase('provisioning');
        await refreshProvisioning();
      } else if (summary.profile.status === 'active') {
        setPhase('authenticated');
      } else {
        // suspended / deleted_pending / deleted
        await tokenStorage.clearTokens();
        clearAuthState();
      }
    } catch {
      await tokenStorage.clearTokens();
      clearAuthState();
    }
  }, [clearAuthState, refreshProvisioning]);

  // Initial session hydration + subscribe to 401 expiry events
  useEffect(() => {
    void refreshSession();
    return subscribeSessionExpired(() => {
      clearAuthState();
    });
  }, [refreshSession, clearAuthState]);

  // Poll provisioning status every 2s while user is in 'provisioning' phase
  useEffect(() => {
    if (phase !== 'provisioning') {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      return;
    }

    pollTimerRef.current = setInterval(() => {
      void refreshProvisioning();
    }, 2000);

    return () => {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [phase, refreshProvisioning]);

  const signIn = useCallback(
    async (opts?: SignInOptions | 'login' | 'consent') => {
      if (isSigningIn) return;
      setIsSigningIn(true);
      setAuthError(null);

      const resolvedOpts: SignInOptions =
        typeof opts === 'string' ? { prompt: opts } : (opts ?? {});

      try {
        const redirectUri = AuthSession.makeRedirectUri({
          scheme: 'mobile',
          path: 'auth/callback',
        });

        const codeVerifier = await generateCodeVerifier();
        const codeChallenge = await generateCodeChallenge(codeVerifier);
        const authInit = await platform.identity.getAuthorizeUrl({
          redirectUri,
          codeChallenge,
          prompt: resolvedOpts.prompt,
          screenHint: resolvedOpts.screenHint,
        });

        const result = await WebBrowser.openAuthSessionAsync(
          authInit.authorizeUrl,
          redirectUri,
        );

        if (result.type !== 'success' || !result.url) {
          if (result.type === 'cancel' || result.type === 'dismiss') {
            return;
          }
          throw new Error('Authentication session did not complete.');
        }

        const { code, state, error } = parseCallbackParams(result.url);
        if (error) {
          throw new Error(error);
        }
        if (!code) {
          throw new Error('Missing authorization code in callback.');
        }
        if (state && state !== authInit.state) {
          throw new Error('OAuth state mismatch. Please try signing in again.');
        }

        const bundle = await platform.identity.exchangeCode({
          code,
          codeVerifier,
          redirectUri,
        });

        await tokenStorage.setTokens({
          accessToken: bundle.accessToken,
          refreshToken: bundle.refreshToken,
        });

        setUser(bundle.profile);
        setScopes([]);

        if (bundle.profile.status === 'provisioning') {
          setPhase('provisioning');
          await refreshProvisioning();
        } else {
          setPhase('authenticated');
        }
      } catch (err) {
        const message =
          err instanceof SdkError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Unable to sign in right now.';
        setAuthError(message);
      } finally {
        setIsSigningIn(false);
      }
    },
    [isSigningIn, refreshProvisioning],
  );

  const signOut = useCallback(async () => {
    try {
      const stored = await tokenStorage.getTokens();
      if (stored?.refreshToken) {
        await platform.identity.logout(stored.refreshToken);
      }
    } catch {
      // Always clear local session even if server logout call fails
    } finally {
      await tokenStorage.clearTokens();
      clearAuthState();
    }
  }, [clearAuthState]);

  const value = useMemo<AuthContextValue>(
    () => ({
      phase,
      user,
      scopes,
      provisioning,
      isSigningIn,
      authError,
      signIn,
      signOut,
      refreshSession,
      refreshProvisioning,
    }),
    [
      phase,
      user,
      scopes,
      provisioning,
      isSigningIn,
      authError,
      signIn,
      signOut,
      refreshSession,
      refreshProvisioning,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}
