import { supabase } from './supabase';
import { RegisteredQuest, DiaryEntry, Wish } from '@/types';

export const WISH_SYNC_MARKER = '__WISH_SYNC__';
const REACTIONS_TAG_REGEX = /\n?\[\[reactions:([^\]]*)\]\]/g;
const META_TAG_REGEX = /\n?\[\[meta:([^\n]*?)\]\]/g;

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

export const serializeDiaryContent = (
  content: string,
  reactions?: string[],
  meta?: { location?: string; people?: string; feeling?: string }
): string => {
  let cleanContent = content
    .replace(REACTIONS_TAG_REGEX, '')
    .replace(META_TAG_REGEX, '')
    .trimEnd();

  const metaObj: Record<string, string> = {};
  if (meta?.location) metaObj.location = meta.location;
  if (meta?.people) metaObj.people = meta.people;
  if (meta?.feeling) metaObj.feeling = meta.feeling;

  if (Object.keys(metaObj).length > 0) {
    cleanContent += `\n[[meta:${JSON.stringify(metaObj)}]]`;
  }
  if (reactions && reactions.length > 0) {
    cleanContent += `\n[[reactions:${reactions.join('|')}]]`;
  }
  return cleanContent;
};

export const parseDiaryContent = (rawContent: string): {
  content: string;
  reactions: string[];
  location?: string;
  people?: string;
  feeling?: string;
} => {
  let text = rawContent || '';
  let reactions: string[] = [];
  let location: string | undefined;
  let people: string | undefined;
  let feeling: string | undefined;

  const reactionMatches = Array.from(text.matchAll(REACTIONS_TAG_REGEX));
  if (reactionMatches.length > 0) {
    const last = reactionMatches[reactionMatches.length - 1];
    reactions = last[1]
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    text = text.replace(REACTIONS_TAG_REGEX, '');
  }

  const metaMatches = Array.from(text.matchAll(META_TAG_REGEX));
  if (metaMatches.length > 0) {
    const last = metaMatches[metaMatches.length - 1];
    try {
      const parsed = JSON.parse(last[1]);
      if (parsed && typeof parsed === 'object') {
        if (typeof parsed.location === 'string') location = parsed.location;
        if (typeof parsed.people === 'string') people = parsed.people;
        if (typeof parsed.feeling === 'string') feeling = parsed.feeling;
      }
    } catch {
      // ignore malformed meta tag
    }
    text = text.replace(META_TAG_REGEX, '');
  }

  return { content: text.trimEnd(), reactions, location, people, feeling };
};

export const diaryToRow = (d: DiaryEntry) => ({
  id: d.id,
  date: d.date,
  content: serializeDiaryContent(d.content, d.reactions, {
    location: d.location,
    people: d.people,
    feeling: d.feeling,
  }),
  emotion: d.emotion,
});

export const rowToDiary = (row: any): DiaryEntry => {
  const { content, reactions, location, people, feeling } = parseDiaryContent(row.content);
  return {
    id: row.id,
    date: row.date,
    content,
    emotion: row.emotion,
    ...(location ? { location } : {}),
    ...(people ? { people } : {}),
    ...(feeling ? { feeling } : {}),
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

// 複数クエストの一括削除（URL長制限を避けるため100件ずつ分割）
export async function syncDeleteQuestsByIds(ids: string[]) {
  try {
    if (ids.length === 0) return;
    const chunkSize = 100;
    for (let i = 0; i < ids.length; i += chunkSize) {
      const chunk = ids.slice(i, i + chunkSize);
      const { error } = await supabase
        .from('shared_quests')
        .delete()
        .in('id', chunk);
      if (error) console.error('Error bulk deleting quests in Supabase:', error);
    }
  } catch (err) {
    console.error('Failed to bulk sync delete quests:', err);
  }
}

// ============================================================
// 直列化キュー＆ペンディングロック（連打・通信順逆転・Realtime自己エコーによる星消失を防止）
// ============================================================
let profileQueue: Promise<void> = Promise.resolve();
let pendingProfileSyncCount = 0;

const entityQueues = new Map<string, Promise<void>>();
const pendingEntityCounts = new Map<string, number>();

export function isProfileSyncPending(): boolean {
  return pendingProfileSyncCount > 0;
}

export function isEntitySyncPending(id?: string): boolean {
  if (!id) return false;
  return (pendingEntityCounts.get(id) ?? 0) > 0;
}

function incrementEntityPending(id: string) {
  pendingEntityCounts.set(id, (pendingEntityCounts.get(id) ?? 0) + 1);
}

function decrementEntityPending(id: string) {
  const next = (pendingEntityCounts.get(id) ?? 1) - 1;
  if (next <= 0) {
    pendingEntityCounts.delete(id);
  } else {
    pendingEntityCounts.set(id, next);
  }
}

function enqueueEntityTask<T>(id: string, task: () => Promise<T>): Promise<T> {
  incrementEntityPending(id);
  const prev = entityQueues.get(id) ?? Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(task)
    .finally(() => {
      decrementEntityPending(id);
    });
  entityQueues.set(
    id,
    next.then(
      () => undefined,
      () => undefined
    )
  );
  return next;
}

function enqueueProfileTask<T>(task: () => Promise<T>): Promise<T> {
  pendingProfileSyncCount++;
  const prev = profileQueue;
  const next = prev
    .catch(() => {})
    .then(task)
    .finally(() => {
      pendingProfileSyncCount = Math.max(0, pendingProfileSyncCount - 1);
    });
  profileQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

const waitMs = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function saveWishRowWithRetry(wish: Wish, maxAttempts = 3): Promise<boolean> {
  const row = wishToRow(wish);
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const { error } = await supabase
        .from('shared_quests')
        .upsert(row, { onConflict: 'id' });
      if (!error) return true;
      console.error(`Error syncing wish to Supabase (attempt ${attempt}):`, error);
    } catch (err) {
      console.error(`Failed to sync save wish (attempt ${attempt}):`, err);
    }
    if (attempt < maxAttempts) {
      await waitMs(250 * attempt);
    }
  }
  return false;
}

async function adjustProfileStarsWithCAS(delta: number): Promise<number | null> {
  if (delta === 0) return null;

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const { data: row, error: fetchError } = await supabase
        .from('shared_profile')
        .select('total_stars')
        .eq('id', 'default_family')
        .single();

      if (fetchError || !row) {
        console.error('Error reading profile stars for CAS:', fetchError);
        if (attempt < 4) await waitMs(200 * (attempt + 1));
        continue;
      }

      const currentRemoteStars = Number(row.total_stars) || 0;
      const nextStars = Math.max(0, currentRemoteStars + delta);

      const { data: updatedRows, error: updateError } = await supabase
        .from('shared_profile')
        .update({ total_stars: nextStars, updated_at: new Date().toISOString() })
        .eq('id', 'default_family')
        .eq('total_stars', currentRemoteStars)
        .select('total_stars');

      if (updateError) {
        console.error('Error updating profile stars with CAS:', updateError);
        if (attempt < 4) await waitMs(200 * (attempt + 1));
        continue;
      }

      if (updatedRows && updatedRows.length > 0) {
        return Number(updatedRows[0].total_stars);
      }
      // 別端末による同時更新と競合した場合は再取得してリトライ
    } catch (err) {
      console.error('Failed CAS profile star adjustment:', err);
      if (attempt < 4) await waitMs(200 * (attempt + 1));
    }
  }
  return null;
}

// ほしいものをSupabaseへ保存 / 更新（アイテム単位で直列化）
export function syncSaveWish(wish: Wish): Promise<boolean> {
  return enqueueEntityTask(wish.id, () => saveWishRowWithRetry(wish));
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

// ほしいものへの星チャージ・払い戻しを直列＋CASで同期
export function syncWishAndProfileStars(
  wish: Wish,
  starDelta: number,
  onConfirmed?: (confirmedTotalStars: number) => void
): Promise<void> {
  return enqueueProfileTask(() =>
    enqueueEntityTask(wish.id, async () => {
      const saved = await saveWishRowWithRetry(wish);
      if (!saved) return;
      if (starDelta !== 0) {
        const confirmed = await adjustProfileStarsWithCAS(starDelta);
        if (confirmed !== null && onConfirmed && pendingProfileSyncCount <= 1) {
          onConfirmed(confirmed);
        }
      }
    })
  );
}

// ほしいものの削除（DB上で実際に削除できた場合のみ星を返還）
export function syncDeleteWishAndRefundStars(
  id: string,
  refundStars: number,
  onConfirmed?: (confirmedTotalStars: number) => void
): Promise<void> {
  return enqueueProfileTask(() =>
    enqueueEntityTask(id, async () => {
      try {
        const { data: deletedRows, error } = await supabase
          .from('shared_quests')
          .delete()
          .eq('id', id)
          .select('id');

        if (error) {
          console.error('Error deleting wish in Supabase:', error);
          return;
        }

        if (deletedRows && deletedRows.length > 0 && refundStars > 0) {
          const confirmed = await adjustProfileStarsWithCAS(refundStars);
          if (confirmed !== null && onConfirmed && pendingProfileSyncCount <= 1) {
            onConfirmed(confirmed);
          }
        }
      } catch (err) {
        console.error('Failed to sync delete wish:', err);
      }
    })
  );
}

// ほしいものの削除（返還なし単体削除用）
export function syncDeleteWish(id: string): Promise<void> {
  return syncDeleteWishAndRefundStars(id, 0);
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

// プロフィールの星数増減をCASで安全に同期
export function syncAdjustProfileStars(
  delta: number,
  onConfirmed?: (confirmedTotalStars: number) => void
): Promise<void> {
  if (delta === 0) return Promise.resolve();
  return enqueueProfileTask(async () => {
    const confirmed = await adjustProfileStarsWithCAS(delta);
    if (confirmed !== null && onConfirmed && pendingProfileSyncCount <= 1) {
      onConfirmed(confirmed);
    }
  });
}

// プロフィールの更新（お休みモード等、星数以外の設定用）
export function syncUpdateProfile(updates: { total_stars?: number; is_sleep_mode?: boolean }): Promise<void> {
  return enqueueProfileTask(async () => {
    try {
      const { error } = await supabase
        .from('shared_profile')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', 'default_family');
      if (error) console.error('Error updating profile in Supabase:', error);
    } catch (err) {
      console.error('Failed to sync profile update:', err);
    }
  });
}

const SUPABASE_PAGE_SIZE = 1000;

async function fetchAllRowsPaginated(
  table: string,
  orderColumns: { column: string; ascending: boolean }[]
): Promise<any[] | null> {
  const allRows: any[] = [];
  let from = 0;

  while (true) {
    let query = supabase.from(table).select('*');
    for (const { column, ascending } of orderColumns) {
      query = query.order(column, { ascending });
    }
    const { data, error } = await query.range(from, from + SUPABASE_PAGE_SIZE - 1);
    if (error) {
      console.error(`Error fetching ${table} page at offset ${from}:`, error);
      return null;
    }
    if (!data || data.length === 0) break;
    allRows.push(...data);
    if (data.length < SUPABASE_PAGE_SIZE) break;
    from += SUPABASE_PAGE_SIZE;
  }

  return allRows;
}

// クエストとほしいものを全件ページング取得
export async function fetchAllSharedQuestsAndWishes(): Promise<{
  quests: RegisteredQuest[];
  wishes: Wish[];
} | null> {
  try {
    const allRows = await fetchAllRowsPaginated('shared_quests', [
      { column: 'id', ascending: true },
    ]);
    if (!allRows) return null;

    const quests = allRows.filter((r) => !isWishRow(r)).map(rowToQuest);
    const wishes = allRows
      .filter((r) => isWishRow(r))
      .map(rowToWish)
      .filter((w): w is Wish => w !== null)
      .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

    return { quests, wishes };
  } catch (err) {
    console.error('Failed to fetch shared quests and wishes from Supabase:', err);
    return null;
  }
}

// 日記を全件ページング取得
export async function fetchAllSharedDiaries(): Promise<DiaryEntry[] | null> {
  try {
    const allRows = await fetchAllRowsPaginated('shared_diaries', [
      { column: 'created_at', ascending: false },
      { column: 'id', ascending: true },
    ]);
    if (!allRows) return null;
    return allRows.map(rowToDiary);
  } catch (err) {
    console.error('Failed to fetch shared diaries from Supabase:', err);
    return null;
  }
}

// 全データの取得
export async function fetchAllSharedData() {
  try {
    const [questsAndWishes, diaries, profileRes] = await Promise.all([
      fetchAllSharedQuestsAndWishes(),
      fetchAllSharedDiaries(),
      supabase.from('shared_profile').select('*').eq('id', 'default_family').single(),
    ]);

    if (!questsAndWishes || !diaries) return null;

    const profile = profileRes.data || null;

    return {
      quests: questsAndWishes.quests,
      wishes: questsAndWishes.wishes,
      diaries,
      profile,
    };
  } catch (err) {
    console.error('Failed to fetch shared data from Supabase:', err);
    return null;
  }
}
