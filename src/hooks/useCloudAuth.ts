import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { toast } from 'sonner';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  CLOUD_FORCE_PUSH_KEY,
  applyCloudSnapshotToLocalStorage,
  clearLocalCloudDirty,
  clearLocalFinanceSession,
  fetchCloudFinanceData,
  fetchCloudUpdatedAt,
  hasMeaningfulLocalData,
  isCloudConflict,
  isCloudSaveSuccess,
  isNewerTimestamp,
  markLocalCloudDirty,
  readLocalCloudDirty,
  readLocalFinanceSnapshot,
  saveCloudConflictBackup,
  saveCloudFinanceData,
} from '@/lib/cloudSync';

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

const HYDRATED_KEY = 'dindin-cloud-hydrated-user';
const LAST_UPDATED_KEY = 'dindin-cloud-last-updated-at';
const LAST_USER_KEY = 'dindin-cloud-last-user-id';

export function useCloudAuth(syncTriggerKey: string) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('idle');
  const [pendingMigration, setPendingMigration] = useState(false);
  const debounceRef = useRef<number | null>(null);
  const readyToPushRef = useRef(false);
  const lastUpdatedRef = useRef<string | null>(
    typeof window !== 'undefined' ? sessionStorage.getItem(LAST_UPDATED_KEY) : null
  );
  const lastFocusCheckRef = useRef(0);
  const inFlightUserRef = useRef<string | null>(null);

  const recordUpdatedAt = useCallback((value?: string | null) => {
    lastUpdatedRef.current = value ?? null;
    if (value) sessionStorage.setItem(LAST_UPDATED_KEY, value);
    else sessionStorage.removeItem(LAST_UPDATED_KEY);
  }, []);

  const pushLocalSnapshot = useCallback(
    async (userId: string, expectedUpdatedAt: string | null): Promise<'synced' | 'conflict' | 'error'> => {
      const snapshot = readLocalFinanceSnapshot();
      try {
        const result = await saveCloudFinanceData(userId, snapshot, expectedUpdatedAt);
        if (isCloudConflict(result)) {
          saveCloudConflictBackup(snapshot);
          clearLocalCloudDirty();
          applyCloudSnapshotToLocalStorage(result.latest);
          recordUpdatedAt(result.latest.updatedAt ?? null);
          toast.warning('Encontramos uma alteração mais recente feita em outro dispositivo. Atualizando...');
          window.setTimeout(() => window.location.reload(), 900);
          return 'conflict';
        }
        clearLocalCloudDirty();
        recordUpdatedAt(result.updatedAt);
        setSyncStatus('synced');
        return 'synced';
      } catch {
        markLocalCloudDirty(userId, expectedUpdatedAt ?? lastUpdatedRef.current);
        setSyncStatus('error');
        return 'error';
      }
    },
    [recordUpdatedAt]
  );

  const handleSignedInUser = useCallback(async (signedUser: User) => {
    if (inFlightUserRef.current === signedUser.id) return;
    inFlightUserRef.current = signedUser.id;
    try {
      const lastUserId = localStorage.getItem(LAST_USER_KEY);
      if (lastUserId && lastUserId !== signedUser.id) {
        clearLocalFinanceSession();
        sessionStorage.removeItem(HYDRATED_KEY);
        sessionStorage.removeItem(CLOUD_FORCE_PUSH_KEY);
        recordUpdatedAt(null);
      }
      localStorage.setItem(LAST_USER_KEY, signedUser.id);

      // Operações que recarregam após gravar direto no localStorage (ex.: backup ou mudança de startDay)
      if (sessionStorage.getItem(CLOUD_FORCE_PUSH_KEY) === '1') {
        sessionStorage.removeItem(CLOUD_FORCE_PUSH_KEY);
        setSyncStatus('syncing');
        const outcome = await pushLocalSnapshot(signedUser.id, null);
        if (outcome === 'synced') {
          sessionStorage.setItem(HYDRATED_KEY, signedUser.id);
        }
        readyToPushRef.current = true;
        return;
      }

      // Se houve alteração offline pendente deste mesmo usuário, enviar antes de hidratar da nuvem.
      const pendingDirty = readLocalCloudDirty(signedUser.id);
      if (pendingDirty) {
        setSyncStatus('syncing');
        const outcome = await pushLocalSnapshot(signedUser.id, pendingDirty.baseUpdatedAt);
        if (outcome === 'synced') {
          sessionStorage.setItem(HYDRATED_KEY, signedUser.id);
          readyToPushRef.current = true;
          toast.success('Alterações feitas offline foram sincronizadas.');
        } else if (outcome === 'error') {
          readyToPushRef.current = true;
        }
        return;
      }

      const cloud = await fetchCloudFinanceData(signedUser.id);
      if (cloud && (cloud.cycleState || cloud.cyclePlanning || cloud.expenseDomain)) {
        const alreadyHydrated = sessionStorage.getItem(HYDRATED_KEY) === signedUser.id;
        readyToPushRef.current = true;
        setSyncStatus('synced');
        if (!alreadyHydrated) {
          applyCloudSnapshotToLocalStorage(cloud);
          sessionStorage.setItem(HYDRATED_KEY, signedUser.id);
          recordUpdatedAt(cloud.updatedAt ?? null);
          window.location.reload();
        } else if (!lastUpdatedRef.current && cloud.updatedAt) {
          recordUpdatedAt(cloud.updatedAt);
        }
        return;
      }

      const localSnapshot = readLocalFinanceSnapshot();
      if (!lastUserId && hasMeaningfulLocalData(localSnapshot)) {
        setPendingMigration(true);
        readyToPushRef.current = false;
      } else {
        const alreadyHydrated = sessionStorage.getItem(HYDRATED_KEY) === signedUser.id;
        if (!alreadyHydrated) {
          clearLocalFinanceSession();
        }
        const cleanSnapshot = readLocalFinanceSnapshot();
        const result = await saveCloudFinanceData(signedUser.id, cleanSnapshot);
        sessionStorage.setItem(HYDRATED_KEY, signedUser.id);
        if (isCloudSaveSuccess(result)) recordUpdatedAt(result.updatedAt);
        clearLocalCloudDirty();
        readyToPushRef.current = true;
        setSyncStatus('synced');
        if (!alreadyHydrated) {
          window.location.reload();
        }
      }
    } catch (err) {
      console.error('Cloud sync error:', err);
      setSyncStatus('error');
      const detail = err instanceof Error ? err.message : (typeof err === 'object' && err && 'message' in err ? String((err as { message: unknown }).message) : 'Erro desconhecido');
      toast.error(`Erro ao sincronizar com a nuvem: ${detail}`);
    } finally {
      if (inFlightUserRef.current === signedUser.id) {
        inFlightUserRef.current = null;
      }
    }
  }, [pushLocalSnapshot, recordUpdatedAt]);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const currentUser = data.session?.user ?? null;
      setUser(currentUser);
      setLoading(false);
      if (currentUser) void handleSignedInUser(currentUser);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (event === 'SIGNED_IN' && nextUser) {
        void handleSignedInUser(nextUser);
      } else if (event === 'SIGNED_OUT') {
        clearLocalFinanceSession();
        localStorage.removeItem(LAST_USER_KEY);
        sessionStorage.removeItem(HYDRATED_KEY);
        recordUpdatedAt(null);
        readyToPushRef.current = false;
        setPendingMigration(false);
        setSyncStatus('idle');
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [handleSignedInUser, recordUpdatedAt]);

  // Auto-pull newer cloud changes when returning to tab/app, or retry dirty offline push first
  useEffect(() => {
    if (!supabase || !user || pendingMigration) return;

    const retryPendingPush = async (): Promise<boolean> => {
      const pendingDirty = readLocalCloudDirty(user.id);
      if (!pendingDirty) return false;
      setSyncStatus('syncing');
      const outcome = await pushLocalSnapshot(user.id, pendingDirty.baseUpdatedAt ?? lastUpdatedRef.current);
      if (outcome === 'synced') {
        toast.success('Alterações feitas offline foram sincronizadas.');
      }
      return true;
    };

    const checkForUpdates = async () => {
      if (!readyToPushRef.current) return;
      if (await retryPendingPush()) return;

      const now = Date.now();
      if (now - lastFocusCheckRef.current < 10_000) return;
      lastFocusCheckRef.current = now;

      try {
        const serverUpdatedAt = await fetchCloudUpdatedAt(user.id);
        if (isNewerTimestamp(serverUpdatedAt, lastUpdatedRef.current)) {
          const latest = await fetchCloudFinanceData(user.id);
          if (latest) {
            applyCloudSnapshotToLocalStorage(latest);
            recordUpdatedAt(latest.updatedAt ?? serverUpdatedAt);
            toast.info('Dados atualizados a partir de outro dispositivo.');
            window.setTimeout(() => window.location.reload(), 600);
          }
        }
      } catch {
        // Silent fail on background focus check
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') void checkForUpdates();
    };
    const onFocus = () => void checkForUpdates();
    const onOnline = () => {
      if (readyToPushRef.current) void retryPendingPush();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onOnline);
    };
  }, [user, pendingMigration, pushLocalSnapshot, recordUpdatedAt]);

  // Auto-sync local mutations to Supabase when authenticated and hydrated (with conflict protection)
  useEffect(() => {
    if (!supabase || !user || !readyToPushRef.current || pendingMigration) return;

    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    setSyncStatus('syncing');
    debounceRef.current = window.setTimeout(() => {
      const pendingDirty = readLocalCloudDirty(user.id);
      void pushLocalSnapshot(user.id, pendingDirty ? pendingDirty.baseUpdatedAt : lastUpdatedRef.current);
    }, 700);

    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [user, syncTriggerKey, pendingMigration, pushLocalSnapshot]);

  const signIn = async (email: string, password: string) => {
    if (!supabase) throw new Error('Supabase não configurado.');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  };

  const signUp = async (email: string, password: string) => {
    if (!supabase) throw new Error('Supabase não configurado.');
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
    return { needsConfirmation: !data.session };
  };

  const signInWithGoogle = async () => {
    if (!supabase) throw new Error('Supabase não configurado.');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (error) throw error;
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    toast.success('Você saiu da sua conta.');
  };

  const migrateLocalToCloud = async () => {
    if (!user) return;
    try {
      setSyncStatus('syncing');
      const localSnapshot = readLocalFinanceSnapshot();
      const result = await saveCloudFinanceData(user.id, localSnapshot);
      sessionStorage.setItem(HYDRATED_KEY, user.id);
      if (isCloudSaveSuccess(result)) recordUpdatedAt(result.updatedAt);
      clearLocalCloudDirty();
      readyToPushRef.current = true;
      setPendingMigration(false);
      setSyncStatus('synced');
      toast.success('Seus dados locais foram salvos na nuvem!');
    } catch {
      setSyncStatus('error');
      toast.error('Erro ao enviar dados para a nuvem.');
    }
  };

  const skipMigrationAndStartFresh = async () => {
    if (!user) return;
    try {
      setSyncStatus('syncing');
      clearLocalFinanceSession();
      const result = await saveCloudFinanceData(user.id, { cycleState: null, cyclePlanning: null, expenseDomain: null });
      sessionStorage.setItem(HYDRATED_KEY, user.id);
      if (isCloudSaveSuccess(result)) recordUpdatedAt(result.updatedAt);
      clearLocalCloudDirty();
      readyToPushRef.current = true;
      setPendingMigration(false);
      setSyncStatus('synced');
      toast.success('Conta inicializada na nuvem.');
      window.location.reload();
    } catch {
      setSyncStatus('error');
      toast.error('Erro ao inicializar conta na nuvem.');
    }
  };

  return {
    user,
    loading,
    syncStatus,
    pendingMigration,
    isConfigured: isSupabaseConfigured,
    signIn,
    signUp,
    signInWithGoogle,
    signOut,
    migrateLocalToCloud,
    skipMigrationAndStartFresh,
  };
}
