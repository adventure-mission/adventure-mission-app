'use client';

import { useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { useAppStore, initialQuests } from '@/store/useAppStore';
import {
  fetchAllSharedData,
  fetchAllSharedQuestsAndWishes,
  fetchAllSharedDiaries,
  isEntitySyncPending,
  isProfileSyncPending,
  isWishRow,
  rowToQuest,
  rowToWish,
  rowToDiary,
  syncSaveQuestsBulk,
  syncSaveWishesBulk,
} from '@/lib/syncService';

export default function SupabaseSyncProvider({ children }: { children: React.ReactNode }) {
  const syncFromRemote = useAppStore((state) => state.syncFromRemote);
  const isInitializedRef = useRef(false);
  const wishesReadyRef = useRef(false);

  useEffect(() => {
    if (isInitializedRef.current) return;
    isInitializedRef.current = true;

    // 1. 初回データ取得
    const initSync = async () => {
      try {
        const data = await fetchAllSharedData();
        if (data) {
          if (data.quests.length === 0) {
            await syncSaveQuestsBulk(initialQuests);
          }

          // クラウドにほしいものデータがまだ無い初回は、端末内の既存データ（補填済みの星数等）をクラウドへアップロード
          if (data.wishes.length === 0) {
            const localWishes = useAppStore.getState().wishes;
            if (localWishes.length > 0) {
              await syncSaveWishesBulk(localWishes);
            }
          }
          wishesReadyRef.current = true;

          syncFromRemote({
            ...(data.quests.length > 0 ? { quests: data.quests } : {}),
            ...(data.wishes.length > 0 ? { wishes: data.wishes } : {}),
            diaries: data.diaries,
            profile: data.profile,
          });
          useAppStore.getState().generateRecurringInstances();
        }
      } catch (err) {
        console.error('Supabase initial sync error:', err);
      } finally {
        useAppStore.getState().setHasInitialSynced(true);
      }
    };

    initSync();

    // 2. リアルタイムリスナーの登録（変更行のペイロードを差分反映し、都度全件取得しない）
    const channel = supabase
      .channel('family_shared_channel')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'shared_quests' },
        async (payload) => {
          try {
            const store = useAppStore.getState();
            if (payload.eventType === 'DELETE') {
              const deletedId = (payload.old as { id?: string } | null)?.id;
              if (deletedId) {
                if (isEntitySyncPending(deletedId)) return;
                store.applyRemoteQuestOrWishDelete(deletedId);
                return;
              }
            } else if (payload.new && (payload.new as { id?: string }).id) {
              const changedId = (payload.new as { id: string }).id;
              if (isEntitySyncPending(changedId)) return;
              if (isWishRow(payload.new)) {
                const wish = rowToWish(payload.new);
                if (wish) {
                  store.applyRemoteWishUpsert(wish);
                  return;
                }
              } else {
                store.applyRemoteQuestUpsert(rowToQuest(payload.new));
                return;
              }
            }

            // ペイロードが不完全な場合のみフォールバックで全件同期
            const result = await fetchAllSharedQuestsAndWishes();
            if (result) {
              syncFromRemote({
                quests: result.quests,
                ...(wishesReadyRef.current || result.wishes.length > 0 ? { wishes: result.wishes } : {}),
              });
            }
          } catch (e) {
            console.error('Realtime quests/wishes sync error:', e);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'shared_diaries' },
        async (payload) => {
          try {
            const store = useAppStore.getState();
            if (payload.eventType === 'DELETE') {
              const deletedId = (payload.old as { id?: string } | null)?.id;
              if (deletedId) {
                store.applyRemoteDiaryDelete(deletedId);
                return;
              }
            } else if (payload.new && (payload.new as { id?: string }).id) {
              store.applyRemoteDiaryUpsert(rowToDiary(payload.new));
              return;
            }

            const diaries = await fetchAllSharedDiaries();
            if (diaries) {
              syncFromRemote({ diaries });
            }
          } catch (e) {
            console.error('Realtime diaries sync error:', e);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'shared_profile' },
        (payload) => {
          if (payload.new) {
            const incoming = { ...(payload.new as Record<string, any>) };
            // 自身の星数変更がキュー処理中の場合は古いRealtimeエコーで上書きしない
            if (isProfileSyncPending()) {
              delete incoming.total_stars;
            }
            syncFromRemote({ profile: incoming });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [syncFromRemote]);

  return <>{children}</>;
}
