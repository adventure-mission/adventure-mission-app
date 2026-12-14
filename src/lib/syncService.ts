import { supabase } from './supabase';
import { RegisteredQuest, DiaryEntry, Wish } from '@/types';

export const WISH_SYNC_MARKER = '__WISH_SYNC__';
const REACTIONS_TAG_REGEX = /\n?\[\[reactions:([^\]]*)\]\]\s*$/;

export const isWishRow = (row: any): boolean => {
  return Boolean(row && row.promise === WISH_SYNC_MARKER);
};

export const questToRow = (q: RegisteredQuest) => ({
  id: q.id,
  title: q.title,
  type: q.type,
  date: q.date,
  time: q.time ?? null,
  location: q.location ?? null,
  people: q.people ?? null,
  goal: q.goal ?? null,
  promise: q.promise ?? null,
  reward: q.stamp ? `stamp:${q.stamp}` : (q.reward ?? null),
  difficulty: q.difficulty ?? 1,
  status: q.status ?? 'todo',
  is_recurring: q.isRecurring ?? false,
  recurrence_days: q.recurrenceDays ?? [],
  parent_recurring_id: q.parentRecurringId ?? null,
  is_event_judgment_day: q.isEventJudgmentDay ?? false,
  bonus_stars: q.bonusStars ?? 0,
});

export const rowToQuest = (row: any): RegisteredQuest => {
  let stamp: string | undefined = undefined;
  let reward: string | undefined = row.reward ?? undefined;
  if (reward && typeof reward === 'string' && reward.startsWith('stamp:')) {
    stamp = reward.slice(6);
    reward = undefined;
  }

  return {
    id: row.id,
    title: row.title,
    type: row.type,
    date: row.date,
    time: row.time ?? undefined,
    location: row.location ?? undefined,
    people: row.people ?? undefined,
    goal: row.goal ?? undefined,
    promise: row.promise ?? undefined,
    reward,
    stamp,
    difficulty: Number(row.difficulty) || 1,
    status: row.status,
    isRecurring: Boolean(row.is_recurring),
    recurrenceDays: row.recurrence_days || [],
    parentRecurringId: row.parent_recurring_id ?? undefined,
    isEventJudgmentDay: Boolean(row.is_event_judgment_day),
    bonusStars: Number(row.bonus_stars) || 0,
  };
};

export const wishToRow = (w: Wish) => ({
  id: w.id,
  title: w.title,
  type: 'event',
  date: '1970-01-01',
  time: null,
  location: null,
  people: null,
  goal: JSON.stringify(w),
  promise: WISH_SYNC_MARKER,
  reward: null,
  difficulty: 1,
  status: 'completed',
  is_recurring: false,
  recurrence_days: [],
  parent_recurring_id: null,
  is_event_judgment_day: false,
  bonus_stars: 0,
});

export const rowToWish = (row: any): Wish | null => {
  try {
    if (!row || !row.goal) return null;
    const parsed = JSON.parse(row.goal) as Wish;
    if (!parsed || !parsed.id || !parsed.title) return null;
    return parsed;
  } catch {
    return null;
  }
};

export const serializeDiaryContent = (content: string, reactions?: string[]): string => {
  const cleanContent = content.replace(REACTIONS_TAG_REGEX, '').trimEnd();
  if (reactions && reactions.length > 0) {
    return `${cleanContent}\n[[reactions:${reactions.join('|')}]]`;
  }
  return cleanContent;
};

export const parseDiaryContent = (rawContent: string): { content: string; reactions: string[] } => {
  const safeRaw = rawContent || '';
  const match = safeRaw.match(REACTIONS_TAG_REGEX);
  if (!match) {
    return { content: safeRaw, reactions: [] };
  }
  const reactions = match[1]
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);
  const content = safeRaw.replace(REACTIONS_TAG_REGEX, '').trimEnd();
  return { content, reactions };
};

export const diaryToRow = (d: DiaryEntry) => ({
  id: d.id,
  date: d.date,
  content: serializeDiaryContent(d.content, d.reactions),
  emotion: d.emotion,
});

export const rowToDiary = (row: any): DiaryEntry => {
  const { content, reactions } = parseDiaryContent(row.content);
  return {
    id: row.id,
    date: row.date,
    content,
    emotion: row.emotion,
    reactions: reactions.length > 0 ? reactions : undefined,
  };
};

// クエストをSupabaseへ保存 / 更新
export async function syncSaveQuest(quest: RegisteredQuest) {
  try {
    const row = questToRow(quest);
    const { error } = await supabase
      .from('shared_quests')
      .upsert(row, { onConflict: 'id' });
    if (error) console.error('Error syncing quest to Supabase:', error);
  } catch (err) {
    console.error('Failed to sync save quest:', err);
  }
}

// 複数クエストの一括保存
export async function syncSaveQuestsBulk(quests: RegisteredQuest[]) {
  try {
    if (quests.length === 0) return;
    const rows = quests.map(questToRow);
    const { error } = await supabase
      .from('shared_quests')
      .upsert(rows, { onConflict: 'id' });
    if (error) console.error('Error bulk syncing quests to Supabase:', error);
  } catch (err) {
    console.error('Failed to bulk sync save quests:', err);
  }
}

// クエストのステータス更新
export async function syncUpdateQuestStatus(id: string, status: string, stamp?: string) {
  try {
    const updateData: any = { status };
    if (stamp) {
      updateData.reward = `stamp:${stamp}`;
    }
    const { error } = await supabase
      .from('shared_quests')
      .update(updateData)
      .eq('id', id);
    if (error) console.error('Error updating quest status in Supabase:', error);
  } catch (err) {
    console.error('Failed to sync update quest status:', err);
  }
}

// クエストの削除
export async function syncDeleteQuest(id: string, cascadeRecurring = false) {
  try {
    if (cascadeRecurring) {
      const { error } = await supabase
        .from('shared_quests')
        .delete()
        .or(`id.eq.${id},parent_recurring_id.eq.${id}`);
      if (error) console.error('Error cascade deleting quest in Supabase:', error);
    } else {
      const { error } = await supabase
        .from('shared_quests')
        .delete()
        .eq('id', id);
      if (error) console.error('Error deleting quest in Supabase:', error);
    }
  } catch (err) {
    console.error('Failed to sync delete quest:', err);
  }
}

// 複数クエストの一括削除
export async function syncDeleteQuestsByIds(ids: string[]) {
  try {
    if (ids.length === 0) return;
    const { error } = await supabase
      .from('shared_quests')
      .delete()
      .in('id', ids);
    if (error) console.error('Error bulk deleting quests in Supabase:', error);
  } catch (err) {
    console.error('Failed to bulk sync delete quests:', err);
  }
}

// ほしいものをSupabaseへ保存 / 更新
export async function syncSaveWish(wish: Wish) {
  try {
    const row = wishToRow(wish);
    const { error } = await supabase
      .from('shared_quests')
      .upsert(row, { onConflict: 'id' });
    if (error) console.error('Error syncing wish to Supabase:', error);
  } catch (err) {
    console.error('Failed to sync save wish:', err);
  }
}

// 複数のほしいものを一括保存
export async function syncSaveWishesBulk(wishes: Wish[]) {
  try {
    if (wishes.length === 0) return;
    const rows = wishes.map(wishToRow);
    const { error } = await supabase
      .from('shared_quests')
      .upsert(rows, { onConflict: 'id' });
    if (error) console.error('Error bulk syncing wishes to Supabase:', error);
  } catch (err) {
    console.error('Failed to bulk sync save wishes:', err);
  }
}

// ほしいものの削除
export async function syncDeleteWish(id: string) {
  try {
    const { error } = await supabase
      .from('shared_quests')
      .delete()
      .eq('id', id);
    if (error) console.error('Error deleting wish in Supabase:', error);
  } catch (err) {
    console.error('Failed to sync delete wish:', err);
  }
}

// 日記の保存 / 更新（リアクション含む）
export async function syncSaveDiary(diary: DiaryEntry) {
  try {
    const row = diaryToRow(diary);
    const { error } = await supabase
      .from('shared_diaries')
      .upsert(row, { onConflict: 'id' });
    if (error) console.error('Error syncing diary to Supabase:', error);
  } catch (err) {
    console.error('Failed to sync diary:', err);
  }
}

// プロフィールの更新
export async function syncUpdateProfile(updates: { total_stars?: number; is_sleep_mode?: boolean }) {
  try {
    const { error } = await supabase
      .from('shared_profile')
      .update(updates)
      .eq('id', 'default_family');
    if (error) console.error('Error updating profile in Supabase:', error);
  } catch (err) {
    console.error('Failed to sync profile update:', err);
  }
}

// 全データの取得
export async function fetchAllSharedData() {
  try {
    const [questsRes, diariesRes, profileRes] = await Promise.all([
      supabase.from('shared_quests').select('*'),
      supabase.from('shared_diaries').select('*').order('created_at', { ascending: false }),
      supabase.from('shared_profile').select('*').eq('id', 'default_family').single(),
    ]);

    const allRows = questsRes.data || [];
    const quests = allRows.filter((r) => !isWishRow(r)).map(rowToQuest);
    const wishes = allRows
      .filter((r) => isWishRow(r))
      .map(rowToWish)
      .filter((w): w is Wish => w !== null)
      .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    const diaries = diariesRes.data ? diariesRes.data.map(rowToDiary) : [];
    const profile = profileRes.data || null;

    return { quests, wishes, diaries, profile };
  } catch (err) {
    console.error('Failed to fetch shared data from Supabase:', err);
    return null;
  }
}
