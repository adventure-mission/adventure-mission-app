import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { type Profile, type RegisteredQuest, type QuestTemplate, type QuestStatus, type DiaryEntry, type Wish, type WishStatus } from '@/types';
import {
  syncSaveQuestsBulk,
  syncUpdateQuestStatus,
  syncSaveDiary,
  syncUpdateProfile,
  syncDeleteQuest,
  syncDeleteQuestsByIds,
  syncSaveWish,
  syncDeleteWish,
} from '@/lib/syncService';
import { formatLocalDate, getTodayLocalDateStr, parseLocalDateStr } from '@/lib/dateUtils';
import { isStaleRecurringTodo } from '@/lib/streak';

// 初期状態のための日付文字列取得 (ローカル時間・JST基準)
const getTodayStr = (offset = 0) => getTodayLocalDateStr(offset);

// 初期の親設定プリセットテンプレート
const initialPresets: QuestTemplate[] = [
  { id: 'pt1', title: '朝食を食べる', type: 'mission', difficulty: 1, goal: 'よく噛んで食べる', promise: '行儀良く食べる' },
  { id: 'pt2', title: '学校の準備をする', type: 'mission', difficulty: 2, goal: '教科書と筆箱を入れる', promise: '前日の夜に行う' },
  { id: 'pt3', title: '公文の宿題', type: 'mission', difficulty: 3, goal: 'プリントを3枚解く', promise: '片付けをする' },
  { id: 'pt4', title: '歯磨きをする', type: 'mission', difficulty: 1, goal: '5分間磨く', promise: '綺麗に磨く' },
  { id: 'pt5', title: '歯医者の検診', type: 'event', difficulty: 4, goal: '落ち着いて受ける', promise: '大きく口を開ける' }
];

// 初期の登録済み予定（地図に表示されるピン）
export const initialQuests: RegisteredQuest[] = [
  // 過去2日分の完了済み履歴（ストリーク初期値: 2日連続）
  { id: 'q_hist_1', title: '朝食を食べる', type: 'mission', date: getTodayStr(-2), difficulty: 1, status: 'completed', goal: 'よく噛んで食べる' },
  { id: 'q_hist_2', title: '学校の準備をする', type: 'mission', date: getTodayStr(-2), difficulty: 2, status: 'completed' },
  { id: 'q_hist_3', title: '歯磨きをする', type: 'mission', date: getTodayStr(-2), difficulty: 1, status: 'completed' },
  { id: 'q_hist_4', title: '朝食を食べる', type: 'mission', date: getTodayStr(-1), difficulty: 1, status: 'completed', goal: 'よく噛んで食べる' },
  { id: 'q_hist_5', title: '公文の宿題', type: 'mission', date: getTodayStr(-1), difficulty: 3, status: 'completed' },
  { id: 'q_hist_6', title: '歯磨きをする', type: 'mission', date: getTodayStr(-1), difficulty: 1, status: 'completed' },

  // 今日の予定
  { id: 'q1', title: '朝食を食べる', type: 'mission', date: getTodayStr(0), difficulty: 1, status: 'completed', goal: 'よく噛んで食べる', promise: '行儀良く食べる', stamp: '💮 たいへんよくできました', stampViewed: true },
  { id: 'q2', title: '学校の準備をする', type: 'mission', date: getTodayStr(0), difficulty: 2, status: 'pending', goal: '教科書と筆箱を入れる', promise: '前日の夜に行う' },
  { id: 'q3', title: '公文の宿題', type: 'mission', date: getTodayStr(0), difficulty: 3, status: 'todo', goal: 'プリントを3枚解く', promise: '片付けをする' },
  { id: 'q4', title: '歯磨きをする', type: 'mission', date: getTodayStr(0), difficulty: 1, status: 'todo', goal: '5分間磨く', promise: '綺麗に磨く' },
  { id: 'q5', title: '歯医者の検診', type: 'event', date: getTodayStr(0), difficulty: 4, status: 'todo', isEventJudgmentDay: true, bonusStars: 5, goal: '落ち着いて受ける', promise: '大きく口を開ける' },
  // 明日の予定
  { id: 'q6', title: '朝食を食べる', type: 'mission', date: getTodayStr(1), difficulty: 1, status: 'todo', goal: 'よく噛んで食べる' },
  { id: 'q7', title: '学校に行く', type: 'mission', date: getTodayStr(1), difficulty: 2, status: 'todo' },
  { id: 'q8', title: '体操クラブ', type: 'event', date: getTodayStr(1), difficulty: 3, status: 'todo', isEventJudgmentDay: true, bonusStars: 5 },
  { id: 'q9', title: '歯磨きをする', type: 'mission', date: getTodayStr(1), difficulty: 1, status: 'todo' }
];

// 初期のほしいものリスト（クラウドファンディング形式の貯金・交換管理）
export const initialWishes: Wish[] = [
  {
    id: 'w1',
    child_id: 'default_family',
    title: 'ポケモンカード 1パック',
    category: 'toy',
    required_stars: 20,
    allocated_stars: 12,
    memo: '新しい拡張パックを買いたい！',
    estimated_price: 180,
    status: 'saving',
    created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
  {
    id: 'w3',
    child_id: 'default_family',
    title: '新しいマンガ 1冊',
    category: 'experience',
    required_stars: 50,
    allocated_stars: 0,
    memo: '欲しい星の数を親に申請中',
    estimated_price: 550,
    status: 'pending_review',
    created_at: new Date().toISOString(),
  },
];

interface AppState {
  profile: Profile | null;
  isOffline: boolean;
  isSleepMode: boolean;
  activeQuestId: string | null;
  activeSubTaskIndex: number;
  showShineEffect: boolean;
  
  // クエスト・予定のデータ状態
  quests: RegisteredQuest[];
  presetQuests: QuestTemplate[];

  // ほしいものリスト
  wishes: Wish[];

  // Actions
  setProfile: (profile: Profile | null) => void;
  setIsOffline: (isOffline: boolean) => void;
  setIsSleepMode: (isSleepMode: boolean) => void;
  setActiveQuest: (questId: string | null) => void;
  setActiveSubTaskIndex: (index: number) => void;
  triggerShineEffect: () => void;
  clearShineEffect: () => void;

  // 日記（振り返り）
  diaries: DiaryEntry[];

  // 予定操作アクション
  addQuest: (quest: Omit<RegisteredQuest, 'id' | 'status'>) => void;
  addPresetQuest: (template: QuestTemplate) => void;
  updateQuestStatus: (id: string, status: QuestStatus, stamp?: string) => void;
  markStampViewed: (id: string) => void;
  generateRecurringInstances: () => void;
  updateQuest: (id: string, updated: Partial<RegisteredQuest>) => void;
  deleteQuest: (id: string, deleteAllRecurring?: boolean) => void;
  addDiary: (diary: Omit<DiaryEntry, 'id'>) => void;
  toggleDiaryReaction: (diaryId: string, reaction: string) => void;
  markDiaryReactionsViewed: () => void;
  resetToDefaults: () => void;

  // ほしいものリスト操作アクション
  addWish: (wish: Omit<Wish, 'id' | 'child_id' | 'created_at' | 'allocated_stars' | 'status'> & { allocated_stars?: number; status?: WishStatus }) => void;
  updateWish: (id: string, updated: Partial<Wish>) => void;
  deleteWish: (id: string) => void;
  allocateStarsToWish: (wishId: string, amount: number) => boolean;
  requestWishGrant: (wishId: string) => void;
  reviewWishStars: (wishId: string, finalStars: number) => void;
  grantWish: (wishId: string) => void;

  // 全クリボーナス付与アクション
  awardAllClearBonus: (dateStr: string) => boolean;

  // クラウド同期用アクション
  syncFromRemote: (data: { quests?: RegisteredQuest[]; wishes?: Wish[]; diaries?: DiaryEntry[]; profile?: any }) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      profile: null,
      isOffline: false,
      isSleepMode: false,
      activeQuestId: null,
      activeSubTaskIndex: 0,
      showShineEffect: false,
      quests: initialQuests,
      presetQuests: initialPresets,
      diaries: [],
      wishes: initialWishes,

      setProfile: (profile) => set({ profile }),
      setIsOffline: (isOffline) => set({ isOffline }),
      setIsSleepMode: (isSleepMode) => {
        set({ isSleepMode });
        syncUpdateProfile({ is_sleep_mode: isSleepMode });
      },
      setActiveQuest: (questId) => set({ activeQuestId: questId, activeSubTaskIndex: 0 }),
      setActiveSubTaskIndex: (index) => set({ activeSubTaskIndex: index }),
      triggerShineEffect: () => set({ showShineEffect: true }),
      clearShineEffect: () => set({ showShineEffect: false }),

      addQuest: (quest) => {
        const createdQuests: RegisteredQuest[] = [];
        set((state) => {
          const masterId = `q_master_${Date.now()}`;
          const newQuests = [...state.quests];
          
          // 1. マスターレコード（または通常レコード）の登録
          const newQuest: RegisteredQuest = {
            ...quest,
            id: quest.isRecurring ? masterId : `q_custom_${Date.now()}`,
            status: 'todo',
          };
          newQuests.push(newQuest);
          createdQuests.push(newQuest);

          // 2. 繰り返し指定がある場合、今日から60日分の該当曜日分を自動生成して追加
          if (quest.isRecurring && quest.recurrenceDays && quest.recurrenceDays.length > 0) {
            const start = new Date();
            for (let i = 0; i <= 60; i++) {
              const current = new Date(start);
              current.setDate(start.getDate() + i);
              const currentDay = current.getDay(); // 0-6

              if (quest.recurrenceDays.includes(currentDay)) {
                const dateStr = formatLocalDate(current);
                const instance: RegisteredQuest = {
                  ...quest,
                  id: `q_instance_${masterId}_${dateStr}`,
                  date: dateStr,
                  status: 'todo',
                  isRecurring: false,
                  parentRecurringId: masterId
                };
                newQuests.push(instance);
                createdQuests.push(instance);
              }
            }
          }

          return { quests: newQuests };
        });

        // Supabaseへ非同期同期
        syncSaveQuestsBulk(createdQuests);
      },

      addPresetQuest: (template) => set((state) => ({
        presetQuests: [...state.presetQuests, template]
      })),

      updateQuestStatus: (id, status, stamp) => {
        const nowIso = new Date().toISOString();
        set((state) => ({
          quests: state.quests.map((q) => (
            q.id === id
              ? {
                  ...q,
                  status,
                  ...(status === 'pending' ? { completedAt: nowIso } : {}),
                  ...(status === 'todo' ? { completedAt: undefined } : {}),
                  ...(stamp ? { stamp, stampViewed: false } : {}),
                }
              : q
          ))
        }));
        syncUpdateQuestStatus(id, status, stamp);
      },

      markStampViewed: (id) => set((state) => ({
        quests: state.quests.map((q) => (
          q.id === id ? { ...q, stampViewed: true } : q
        ))
      })),

      generateRecurringInstances: () => {
        const addedQuests: RegisteredQuest[] = [];
        const deletedIds: string[] = [];

        set((state) => {
          const recurringMasters = state.quests.filter(
            (q) => q.isRecurring && q.recurrenceDays && q.recurrenceDays.length > 0
          );
          const masterMap = new Map(recurringMasters.map((m) => [m.id, m]));

          // 1. 親の繰り返し曜日設定から外れた未完了(todo)の子インスタンスを除去
          const cleanedQuests = state.quests.filter((q) => {
            if (isStaleRecurringTodo(q, masterMap)) {
              deletedIds.push(q.id);
              return false;
            }
            return true;
          });

          if (recurringMasters.length === 0) {
            return deletedIds.length > 0 ? { quests: cleanedQuests } : {};
          }

          const newQuests = [...cleanedQuests];
          const start = new Date();

          // 2. 今日から60日分の不足インスタンスを生成
          recurringMasters.forEach((master) => {
            for (let i = 0; i <= 60; i++) {
              const current = new Date(start);
              current.setDate(start.getDate() + i);
              const currentDay = current.getDay();

              if (master.recurrenceDays?.includes(currentDay)) {
                const dateStr = formatLocalDate(current);
                const instanceId = `q_instance_${master.id}_${dateStr}`;

                const exists = newQuests.some(
                  (q) =>
                    q.id === instanceId ||
                    (q.parentRecurringId === master.id && q.date === dateStr)
                );
                if (!exists) {
                  const instance: RegisteredQuest = {
                    ...master,
                    id: instanceId,
                    date: dateStr,
                    status: 'todo',
                    isRecurring: false,
                    parentRecurringId: master.id,
                  };
                  newQuests.push(instance);
                  addedQuests.push(instance);
                }
              }
            }
          });

          if (deletedIds.length > 0 || addedQuests.length > 0) {
            return { quests: newQuests };
          }
          return {};
        });

        if (deletedIds.length > 0) {
          syncDeleteQuestsByIds(deletedIds);
        }
        if (addedQuests.length > 0) {
          syncSaveQuestsBulk(addedQuests);
        }
      },

      updateQuest: (id, updated) => {
        const updatedQuests: RegisteredQuest[] = [];
        const deletedIds: string[] = [];

        set((state) => {
          const target = state.quests.find((q) => q.id === id);
          if (!target) return {};

          const nextMaster: RegisteredQuest = { ...target, ...updated };
          const wasOrIsMaster = Boolean(target.isRecurring || nextMaster.isRecurring);
          const nextIsRecurring = Boolean(nextMaster.isRecurring);
          const nextDays = nextMaster.recurrenceDays || [];

          const newQuests: RegisteredQuest[] = [];

          for (const q of state.quests) {
            if (q.id === id) {
              updatedQuests.push(nextMaster);
              newQuests.push(nextMaster);
              continue;
            }

            if (wasOrIsMaster && q.parentRecurringId === id && q.status === 'todo') {
              const dow = parseLocalDateStr(q.date).getDay();
              const shouldKeep = nextIsRecurring && nextDays.includes(dow);
              if (!shouldKeep) {
                deletedIds.push(q.id);
                continue;
              }

              const u: RegisteredQuest = {
                ...q,
                title: updated.title !== undefined ? updated.title : q.title,
                type: updated.type !== undefined ? updated.type : q.type,
                time: updated.time !== undefined ? updated.time : q.time,
                location: updated.location !== undefined ? updated.location : q.location,
                people: updated.people !== undefined ? updated.people : q.people,
                goal: updated.goal !== undefined ? updated.goal : q.goal,
                promise: updated.promise !== undefined ? updated.promise : q.promise,
                reward: updated.reward !== undefined ? updated.reward : q.reward,
                difficulty: updated.difficulty !== undefined ? updated.difficulty : q.difficulty,
                recurrenceDays: nextDays,
                isEventJudgmentDay:
                  updated.isEventJudgmentDay !== undefined
                    ? updated.isEventJudgmentDay
                    : q.isEventJudgmentDay,
                bonusStars: updated.bonusStars !== undefined ? updated.bonusStars : q.bonusStars,
                notifyBeforeMinutes:
                  updated.notifyBeforeMinutes !== undefined
                    ? updated.notifyBeforeMinutes
                    : q.notifyBeforeMinutes,
              };
              updatedQuests.push(u);
              newQuests.push(u);
              continue;
            }

            newQuests.push(q);
          }

          // 新たに追加された曜日の今後60日分インスタンスを生成
          if (nextIsRecurring && nextDays.length > 0) {
            const start = new Date();
            for (let i = 0; i <= 60; i++) {
              const current = new Date(start);
              current.setDate(start.getDate() + i);
              if (!nextDays.includes(current.getDay())) continue;

              const dateStr = formatLocalDate(current);
              const instanceId = `q_instance_${id}_${dateStr}`;
              const exists = newQuests.some(
                (q) => q.id === instanceId || (q.parentRecurringId === id && q.date === dateStr)
              );
              if (!exists) {
                const instance: RegisteredQuest = {
                  ...nextMaster,
                  id: instanceId,
                  date: dateStr,
                  status: 'todo',
                  isRecurring: false,
                  parentRecurringId: id,
                };
                newQuests.push(instance);
                updatedQuests.push(instance);
              }
            }
          }

          return { quests: newQuests };
        });

        if (deletedIds.length > 0) {
          syncDeleteQuestsByIds(deletedIds);
        }
        if (updatedQuests.length > 0) {
          syncSaveQuestsBulk(updatedQuests);
        }
      },

      deleteQuest: (id, deleteAllRecurring = false) => {
        let cascade = deleteAllRecurring;
        set((state) => {
          const target = state.quests.find((q) => q.id === id);
          if (!target) return {};

          const isMaster = target.isRecurring;
          if (isMaster) cascade = true;

          const newQuests = state.quests.filter((q) => {
            if (q.id === id) return false;
            if (cascade && q.parentRecurringId === id) return false;
            return true;
          });

          return { quests: newQuests };
        });

        // Supabaseから削除
        syncDeleteQuest(id, cascade);
      },

      addDiary: (diary) => {
        const newEntry: DiaryEntry = {
          ...diary,
          id: `d_${Date.now()}`
        };
        set((state) => ({
          diaries: [...state.diaries, newEntry]
        }));
        syncSaveDiary(newEntry);
      },

      toggleDiaryReaction: (diaryId, reaction) => {
        let updatedEntry: DiaryEntry | null = null;
        set((state) => ({
          diaries: state.diaries.map((d) => {
            if (d.id !== diaryId) return d;
            const current = d.reactions || [];
            const exists = current.includes(reaction);
            const nextReactions = exists
              ? current.filter((r) => r !== reaction)
              : [...current, reaction];
            updatedEntry = {
              ...d,
              reactions: nextReactions.length > 0 ? nextReactions : undefined,
              // 新規追加時は子ども未読にする
              reactionViewed: exists ? d.reactionViewed : false,
            };
            return updatedEntry;
          })
        }));
        if (updatedEntry) {
          syncSaveDiary(updatedEntry);
        }
      },

      markDiaryReactionsViewed: () => set((state) => ({
        diaries: state.diaries.map((d) =>
          d.reactions && d.reactions.length > 0 && d.reactionViewed === false
            ? { ...d, reactionViewed: true }
            : d
        )
      })),

      resetToDefaults: () => set({
        quests: initialQuests,
        presetQuests: initialPresets,
        diaries: [],
        wishes: initialWishes,
      }),

      addWish: (wish) => {
        const newWish: Wish = {
          ...wish,
          id: `w_${Date.now()}`,
          child_id: 'default_family',
          allocated_stars: wish.allocated_stars ?? 0,
          status: wish.status ?? 'pending_review',
          created_at: new Date().toISOString(),
        };
        set((state) => ({
          wishes: [newWish, ...state.wishes]
        }));
        syncSaveWish(newWish);
      },

      updateWish: (id, updated) => {
        let updatedWish: Wish | null = null;
        set((state) => ({
          wishes: state.wishes.map((w) => {
            if (w.id !== id) return w;
            updatedWish = { ...w, ...updated };
            return updatedWish;
          })
        }));
        if (updatedWish) {
          syncSaveWish(updatedWish);
        }
      },

      deleteWish: (id) => {
        set((state) => {
          const target = state.wishes.find((w) => w.id === id);
          const defaultProfile: Profile = {
            id: 'child_1',
            role: 'child',
            display_name: '礼',
            total_stars: 12,
            is_sleep_mode: false,
            created_at: new Date().toISOString(),
          };
          let newProfile = state.profile || defaultProfile;
          if (target && target.allocated_stars > 0 && target.status !== 'granted') {
            const newTotal = newProfile.total_stars + target.allocated_stars;
            newProfile = { ...newProfile, total_stars: newTotal };
            syncUpdateProfile({ total_stars: newTotal });
          }
          return {
            profile: newProfile,
            wishes: state.wishes.filter((w) => w.id !== id)
          };
        });
        syncDeleteWish(id);
      },

      allocateStarsToWish: (wishId, amount) => {
        let success = false;
        let updatedWish: Wish | null = null;
        set((state) => {
          const wish = state.wishes.find((w) => w.id === wishId);
          if (!wish) return {};

          const defaultProfile: Profile = {
            id: 'child_1',
            role: 'child',
            display_name: '礼',
            total_stars: 12,
            is_sleep_mode: false,
            created_at: new Date().toISOString(),
          };
          const baseProfile = state.profile || defaultProfile;
          const currentStars = baseProfile.total_stars;

          if (amount > 0) {
            if (currentStars < amount) return {};
            const maxNeeded = Math.max(0, wish.required_stars - wish.allocated_stars);
            const actualAdd = Math.min(amount, maxNeeded);
            if (actualAdd <= 0) return {};

            const newAllocated = wish.allocated_stars + actualAdd;
            const newTotalStars = currentStars - actualAdd;
            const newProfile = { ...baseProfile, total_stars: newTotalStars };
            syncUpdateProfile({ total_stars: newTotalStars });
            success = true;
            updatedWish = { ...wish, allocated_stars: newAllocated };
            return {
              profile: newProfile,
              wishes: state.wishes.map((w) => (w.id === wishId ? updatedWish! : w))
            };
          } else if (amount < 0) {
            const refundAmount = Math.min(wish.allocated_stars, Math.abs(amount));
            if (refundAmount <= 0) return {};
            const newAllocated = wish.allocated_stars - refundAmount;
            const newTotalStars = currentStars + refundAmount;
            const newProfile = { ...baseProfile, total_stars: newTotalStars };
            syncUpdateProfile({ total_stars: newTotalStars });
            success = true;
            updatedWish = { ...wish, allocated_stars: newAllocated };
            return {
              profile: newProfile,
              wishes: state.wishes.map((w) => (w.id === wishId ? updatedWish! : w))
            };
          }
          return {};
        });
        if (updatedWish) {
          syncSaveWish(updatedWish);
        }
        return success;
      },

      requestWishGrant: (wishId) => {
        let updatedWish: Wish | null = null;
        set((state) => ({
          wishes: state.wishes.map((w) => {
            if (w.id !== wishId) return w;
            updatedWish = { ...w, status: 'ready_to_grant' };
            return updatedWish;
          })
        }));
        if (updatedWish) {
          syncSaveWish(updatedWish);
        }
      },

      reviewWishStars: (wishId, finalStars) => {
        let updatedWish: Wish | null = null;
        set((state) => ({
          wishes: state.wishes.map((w) => {
            if (w.id !== wishId) return w;
            updatedWish = { ...w, required_stars: finalStars, status: 'saving' };
            return updatedWish;
          })
        }));
        if (updatedWish) {
          syncSaveWish(updatedWish);
        }
      },

      grantWish: (wishId) => {
        let updatedWish: Wish | null = null;
        set((state) => ({
          wishes: state.wishes.map((w) => {
            if (w.id !== wishId) return w;
            updatedWish = { ...w, status: 'granted', granted_at: new Date().toISOString() };
            return updatedWish;
          })
        }));
        if (updatedWish) {
          syncSaveWish(updatedWish);
        }
      },

      awardAllClearBonus: (dateStr) => {
        let awarded = false;
        set((state) => {
          const defaultProfile: Profile = {
            id: 'child_1',
            role: 'child',
            display_name: '礼',
            total_stars: 12,
            is_sleep_mode: false,
            created_at: new Date().toISOString(),
          };
          const baseProfile = state.profile || defaultProfile;

          // すでにその日のボーナスが付与済みなら二重付与しない
          if (baseProfile.last_all_clear_bonus_date === dateStr) {
            return {};
          }

          const newTotalStars = baseProfile.total_stars + 1;
          const newProfile: Profile = {
            ...baseProfile,
            total_stars: newTotalStars,
            last_all_clear_bonus_date: dateStr,
          };
          syncUpdateProfile({ total_stars: newTotalStars });
          awarded = true;
          return { profile: newProfile };
        });
        return awarded;
      },

      syncFromRemote: ({ quests, wishes, diaries, profile }) => set((state) => {
        const updates: Partial<AppState> = {};
        if (quests !== undefined) {
          const existingMap = new Map(state.quests.map((q) => [q.id, q]));
          updates.quests = quests.map((q) => {
            const local = existingMap.get(q.id);
            if (!local) return q;
            return {
              ...q,
              stampViewed: local.stampViewed ?? q.stampViewed,
              completedAt: local.completedAt ?? q.completedAt,
              notifyBeforeMinutes: local.notifyBeforeMinutes ?? q.notifyBeforeMinutes,
            };
          });
        }
        if (wishes !== undefined) {
          updates.wishes = wishes;
        }
        if (diaries !== undefined) {
          const existingDiariesMap = new Map(state.diaries.map((d) => [d.id, d]));
          updates.diaries = diaries.map((d) => {
            const local = existingDiariesMap.get(d.id);
            if (!local) {
              // 他端末から来た新規日記に既に親リアクションがあれば未読扱い
              return d.reactions && d.reactions.length > 0 ? { ...d, reactionViewed: false } : d;
            }
            const localLen = local.reactions?.length ?? 0;
            const remoteLen = d.reactions?.length ?? 0;
            const hasNewReaction = remoteLen > localLen;
            return {
              ...d,
              location: local.location ?? d.location,
              people: local.people ?? d.people,
              event: local.event ?? d.event,
              feeling: local.feeling ?? d.feeling,
              reactionViewed: hasNewReaction ? false : local.reactionViewed,
            };
          });
        }
        if (profile) {
          updates.isSleepMode = profile.is_sleep_mode ?? state.isSleepMode;
          if (profile.display_name || profile.total_stars !== undefined) {
            updates.profile = {
              id: profile.id || 'default_family',
              role: state.profile?.role || 'child',
              display_name: profile.display_name || state.profile?.display_name || '礼',
              total_stars: profile.total_stars ?? state.profile?.total_stars ?? 12,
              is_sleep_mode: profile.is_sleep_mode ?? state.isSleepMode,
              last_all_clear_bonus_date: profile.last_all_clear_bonus_date ?? state.profile?.last_all_clear_bonus_date,
              created_at: state.profile?.created_at || new Date().toISOString(),
            };
          }
        }
        return updates;
      })
    }),
    {
      name: 'adventure-app-storage',
      partialize: (state) => ({
        quests: state.quests,
        presetQuests: state.presetQuests,
        profile: state.profile,
        isSleepMode: state.isSleepMode,
        diaries: state.diaries,
        wishes: state.wishes,
      }),
    }
  )
);
