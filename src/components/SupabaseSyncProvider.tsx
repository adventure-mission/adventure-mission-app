'use client';

import { useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { useAppStore, initialQuests } from '@/store/useAppStore';
import {
  fetchAllSharedData,
  syncSaveQuestsBulk,
  syncSaveWishesBulk,
  isWishRow,
  rowToQuest,
  rowToWish,
  rowToDiary,
} from '@/lib/syncService';
import { type Wish } from '@/types';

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
        }
      } catch (err) {
        console.error('Supabase initial sync error:', err);
      }
    };

    initSync();

    // 2. リアルタイムリスナーの登録（親のスマホ ⇔ 子のスマホ間で即時同期）
    const channel = supabase
      .channel('family_shared_channel')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'shared_quests' },
        async () => {
          try {
            const { data } = await supabase.from('shared_quests').select('*');
            if (data) {
              const quests = data.filter((r) => !isWishRow(r)).map(rowToQuest);
              const wishes = data
                .filter((r) => isWishRow(r))
                .map(rowToWish)
                .filter((w): w is Wish => w !== null)
                .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

              syncFromRemote({
                quests,
                ...(wishesReadyRef.current || wishes.length > 0 ? { wishes } : {}),
              });
            }
          } catch (e) {
            console.error('Realtime quests/wishes fetch error:', e);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'shared_diaries' },
        async () => {
          try {
            const { data } = await supabase
              .from('shared_diaries')
              .select('*')
              .order('created_at', { ascending: false });
            if (data) {
              syncFromRemote({ diaries: data.map(rowToDiary) });
            }
          } catch (e) {
            console.error('Realtime diaries fetch error:', e);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'shared_profile' },
        (payload) => {
          if (payload.new) {
            syncFromRemote({ profile: payload.new });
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
