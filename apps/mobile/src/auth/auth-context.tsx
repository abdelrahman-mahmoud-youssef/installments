import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';
import {
  AccessAction,
  AccessModule,
  changePassword as requestPasswordChange,
  ChangePasswordInput,
  CurrentUser,
  DeleteAccountInput,
  deleteAccount as requestAccountDeletion,
  getMe,
  login,
  register,
  RegisterInput,
  verifyTwoFactor,
} from '@/api/auth';
import {
  isUpgradeRequiredError,
  NetworkError,
  setAccessDeniedHandler,
  setAuthToken,
  setSubscriptionInactiveHandler,
  setUnauthorizedHandler,
  setUpgradeRequiredHandler,
} from '@/api/client';
import {
  CacheOwner,
  restoreQueryCache,
  startQueryCachePersistence,
  stopQueryCachePersistence,
} from '@/lib/query-persistence';
import { accessFingerprint, hasAccess } from '@/lib/staff-access';
import { preferenceStorage, tokenStorage } from '@/lib/storage';
import { forgetPushRegistration, unregisterFromPush } from '@/push/push-device';
import { useTheme } from '@/theme/theme-context';
import { userSnapshotStorage } from './user-snapshot-storage';

function cacheOwnerKey(user: CurrentUser): string {
  return `${user.tenantId}:${user.id}`;
}

function userAccessFingerprint(user: CurrentUser): string {
  return accessFingerprint(user.role, user.walletAccess, user.access);
}

function cacheOwnerOf(user: CurrentUser): CacheOwner {
  return { userKey: cacheOwnerKey(user), accessFingerprint: userAccessFingerprint(user) };
}

export type SignInResult = { status: 'authenticated' } | { status: 'twoFactor'; challengeToken: string };

interface AuthContextValue {
  user: CurrentUser | null;
  isAuthenticated: boolean;
  isReady: boolean;
  isAdmin: boolean;
  isJameyaEnabled: boolean;
  canView: (module: AccessModule) => boolean;
  canAct: (module: AccessModule) => boolean;
  can: (action: AccessAction) => boolean;
  isSubscriptionExpired: boolean;
  isUpgradeRequired: boolean;
  signIn: (email: string, password: string) => Promise<SignInResult>;
  register: (input: RegisterInput) => Promise<void>;
  completeTwoFactor: (challengeToken: string, code: string) => Promise<void>;
  changePassword: (input: ChangePasswordInput) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: (input: DeleteAccountInput) => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [isUpgradeRequired, setIsUpgradeRequired] = useState(false);
  const queryClient = useQueryClient();
  const pendingRefresh = useRef<Promise<void> | null>(null);
  const persistedOwner = useRef<CacheOwner | null>(null);
  const { setBrandColor } = useTheme();

  useEffect(() => {
    if (isReady) {
      setBrandColor(user?.tenant.brandColor ?? null);
    }
  }, [user, isReady, setBrandColor]);

  const clearSession = useCallback(async () => {
    setAuthToken(null);
    setUser(null);
    await stopQueryCachePersistence();
    queryClient.clear();
    await Promise.all([tokenStorage.clear(), userSnapshotStorage.clear()]);
  }, [queryClient]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void clearSession();
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    setUpgradeRequiredHandler(() => setIsUpgradeRequired(true));
    return () => setUpgradeRequiredHandler(null);
  }, []);

  useEffect(() => {
    async function restoreSession(): Promise<void> {
      const token = await tokenStorage.get();
      if (!token) {
        return;
      }
      setAuthToken(token);
      const snapshot = await userSnapshotStorage.get();
      if (snapshot && snapshot.subscription.status !== 'EXPIRED') {
        await restoreQueryCache(cacheOwnerOf(snapshot));
        setUser(snapshot);
        getMe()
          .then(setUser)
          .catch((error: unknown) => {
            if (!(error instanceof NetworkError)) {
              console.warn('Could not refresh the signed-in user', error);
            }
          });
        return;
      }
      const currentUser = await getMe();
      await restoreQueryCache(cacheOwnerOf(currentUser));
      setUser(currentUser);
    }

    restoreSession()
      .catch((error: unknown) =>
        error instanceof NetworkError || isUpgradeRequiredError(error) ? undefined : clearSession(),
      )
      .finally(() => setIsReady(true));
  }, [clearSession]);

  useEffect(() => {
    if (isReady && user) {
      void userSnapshotStorage.set(user);
    }
  }, [user, isReady]);

  const ownerKey = user ? cacheOwnerKey(user) : null;
  const ownerAccess = user ? userAccessFingerprint(user) : null;
  useEffect(() => {
    if (!isReady || !ownerKey || !ownerAccess) {
      return;
    }
    const previous = persistedOwner.current;
    if (previous && previous.userKey === ownerKey && previous.accessFingerprint !== ownerAccess) {
      void queryClient.resetQueries();
    }
    const owner = { userKey: ownerKey, accessFingerprint: ownerAccess };
    persistedOwner.current = owner;
    startQueryCachePersistence(owner);
  }, [isReady, ownerKey, ownerAccess, queryClient]);

  const adoptToken = useCallback(async (accessToken: string) => {
    setAuthToken(accessToken);
    await tokenStorage.set(accessToken);
    const currentUser = await getMe();
    setUser(currentUser);
  }, []);

  const refreshUser = useCallback(async () => {
    setUser(await getMe());
  }, []);

  useEffect(() => {
    setSubscriptionInactiveHandler(() => {
      void refreshUser();
    });
    return () => setSubscriptionInactiveHandler(null);
  }, [refreshUser]);

  useEffect(() => {
    setAccessDeniedHandler(() => {
      if (pendingRefresh.current) {
        return;
      }
      pendingRefresh.current = refreshUser()
        .catch(() => undefined)
        .finally(() => {
          pendingRefresh.current = null;
        });
    });
    return () => setAccessDeniedHandler(null);
  }, [refreshUser]);

  const access = user?.access;
  const canView = useCallback((module: AccessModule) => hasAccess(access, module, 'VIEW'), [access]);
  const canAct = useCallback((module: AccessModule) => hasAccess(access, module, 'ACT'), [access]);
  const can = useCallback((action: AccessAction) => access?.actions[action] === true, [access]);

  const isSignedIn = user !== null;
  useEffect(() => {
    if (!isSignedIn) {
      return;
    }
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refreshUser().catch(() => undefined);
      }
    });
    return () => subscription.remove();
  }, [isSignedIn, refreshUser]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<SignInResult> => {
      const result = await login(email, password);
      if ('requiresTwoFactor' in result) {
        return { status: 'twoFactor', challengeToken: result.challengeToken };
      }
      await adoptToken(result.accessToken);
      return { status: 'authenticated' };
    },
    [adoptToken],
  );

  const completeTwoFactor = useCallback(
    async (challengeToken: string, code: string) => {
      const result = await verifyTwoFactor(challengeToken, code);
      await adoptToken(result.accessToken);
    },
    [adoptToken],
  );

  const changePassword = useCallback(
    async (input: ChangePasswordInput) => {
      const result = await requestPasswordChange(input);
      await adoptToken(result.accessToken);
    },
    [adoptToken],
  );

  const signOut = useCallback(async () => {
    await unregisterFromPush();
    await clearSession();
  }, [clearSession]);

  const deleteAccount = useCallback(
    async (input: DeleteAccountInput) => {
      await requestAccountDeletion(input);
      forgetPushRegistration();
      await preferenceStorage.clear();
      await clearSession();
    },
    [clearSession],
  );

  const registerAccount = useCallback(
    async (input: RegisterInput) => {
      const result = await register(input);
      await adoptToken(result.accessToken);
    },
    [adoptToken],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: user !== null,
      isReady,
      isAdmin: user?.role === 'ADMIN',
      isJameyaEnabled: user?.tenant.jameyaEnabled === true,
      canView,
      canAct,
      can,
      isSubscriptionExpired: user?.subscription.status === 'EXPIRED',
      isUpgradeRequired,
      signIn,
      register: registerAccount,
      completeTwoFactor,
      changePassword,
      signOut,
      deleteAccount,
      refreshUser,
    }),
    [
      user,
      isReady,
      canView,
      canAct,
      can,
      isUpgradeRequired,
      signIn,
      registerAccount,
      completeTwoFactor,
      changePassword,
      signOut,
      deleteAccount,
      refreshUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
