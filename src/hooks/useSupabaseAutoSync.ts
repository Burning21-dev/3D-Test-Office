import { useEffect, useRef } from 'react';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  isSchemaMissingError,
  pullWorkspaceFromSupabase,
  pushWorkspaceToSupabase,
} from '../lib/supabaseSync';
import { useAssetStore } from '../store/useAssetStore';

const AUTO_SYNC_DEBOUNCE_MS = 1200;

/**
 * Automatically hydrates from Supabase on app load (or auto-seeds if tables are empty)
 * and debounces background pushes whenever rooms, categories, or assets change.
 * When Supabase is not configured (local mode), does nothing cleanly.
 */
export function useSupabaseAutoSync(): void {
  const skipNextPushRef = useRef(false);
  const debounceTimerRef = useRef<number | null>(null);
  const inFlightRef = useRef(false);
  const pendingRetryRef = useRef(false);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      useAssetStore.getState().setCloudSyncState({
        cloudSyncStatus: 'local',
        cloudReady: false,
        cloudSyncError: null,
      });
      return;
    }

    let cancelled = false;

    const flushPush = async () => {
      if (cancelled || !useAssetStore.getState().cloudReady) return;
      if (inFlightRef.current) {
        pendingRetryRef.current = true;
        return;
      }

      inFlightRef.current = true;
      useAssetStore.getState().setCloudSyncState({
        cloudSyncStatus: 'syncing',
        cloudSyncError: null,
      });

      try {
        const { rooms, categories, assets } = useAssetStore.getState();
        await pushWorkspaceToSupabase({ rooms, categories, assets });
        if (!cancelled) {
          useAssetStore.getState().setCloudSyncState({
            cloudSyncStatus: 'synced',
            cloudReady: true,
            cloudLastSyncedAt: new Date().toISOString(),
            cloudSyncError: null,
          });
        }
      } catch (err) {
        if (!cancelled) {
          const schemaMissing = isSchemaMissingError(err);
          useAssetStore.getState().setCloudSyncState({
            cloudSyncStatus: schemaMissing ? 'schema_missing' : 'error',
            cloudSyncError:
              err instanceof Error ? err.message : 'Gagal sinkronisasi otomatis ke Supabase.',
          });
        }
      } finally {
        inFlightRef.current = false;
        if (pendingRetryRef.current && !cancelled) {
          pendingRetryRef.current = false;
          void flushPush();
        }
      }
    };

    const initialize = async () => {
      useAssetStore.getState().setCloudSyncState({
        cloudSyncStatus: 'syncing',
        cloudSyncError: null,
      });

      try {
        const snap = await pullWorkspaceFromSupabase();
        if (cancelled) return;

        if (snap.rooms.length > 0) {
          skipNextPushRef.current = true;
          useAssetStore
            .getState()
            .hydrateFromSupabase(
              snap.rooms,
              snap.assets,
              snap.categories.length > 0 ? snap.categories : undefined
            );
          useAssetStore.getState().setCloudSyncState({
            cloudSyncStatus: 'synced',
            cloudReady: true,
            cloudLastSyncedAt: new Date().toISOString(),
            cloudSyncError: null,
          });
        } else {
          // Database tables exist and are empty -> auto-seed current workspace once
          const { rooms, categories, assets } = useAssetStore.getState();
          await pushWorkspaceToSupabase({ rooms, categories, assets });
          if (cancelled) return;
          useAssetStore.getState().setCloudSyncState({
            cloudSyncStatus: 'synced',
            cloudReady: true,
            cloudLastSyncedAt: new Date().toISOString(),
            cloudSyncError: null,
          });
        }
      } catch (err) {
        if (cancelled) return;
        const schemaMissing = isSchemaMissingError(err);
        useAssetStore.getState().setCloudSyncState({
          cloudSyncStatus: schemaMissing ? 'schema_missing' : 'error',
          cloudReady: false,
          cloudSyncError:
            err instanceof Error ? err.message : 'Gagal terhubung ke Supabase saat memuat data.',
        });
      }
    };

    void initialize();

    let prevRooms = useAssetStore.getState().rooms;
    let prevCategories = useAssetStore.getState().categories;
    let prevAssets = useAssetStore.getState().assets;

    const unsubscribe = useAssetStore.subscribe((state) => {
      const dataChanged =
        state.rooms !== prevRooms ||
        state.categories !== prevCategories ||
        state.assets !== prevAssets;

      prevRooms = state.rooms;
      prevCategories = state.categories;
      prevAssets = state.assets;

      if (!dataChanged) return;

      if (skipNextPushRef.current) {
        skipNextPushRef.current = false;
        return;
      }

      if (!state.cloudReady) return;

      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        void flushPush();
      }, AUTO_SYNC_DEBOUNCE_MS);
    });

    return () => {
      cancelled = true;
      unsubscribe();
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);
}
