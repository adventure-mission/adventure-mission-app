'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/store/useAppStore';
import { useQuestSync } from '@/hooks/useQuestSync';
import QuestList from '@/components/child/QuestList';
import ChildBottomNav from '@/components/child/ChildBottomNav';
import { type MapPin, type RegisteredQuest } from '@/types';
import {
  Star,
  WifiOff,
  TrendingUp,
  Shield,
  Flame,
  Sparkles,
  Gift,
  ChevronRight,
  Bell,
  BellOff,
  AlarmClock,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import CampView from '../camp/page';
import { calculateStreak, isStaleRecurringTodo } from '@/lib/streak';
import StreakBadge from '@/components/child/StreakBadge';
import AllClearModal from '@/components/child/AllClearModal';
import StampReceivedModal from '@/components/child/StampReceivedModal';
import { formatLocalDate, getTodayLocalDateStr } from '@/lib/dateUtils';
import {
  parseQuestStartMinutes,
  playGentleChime,
  sendLocalBrowserNotification,
} from '@/lib/missionReminder';

export default function RoutePage() {
  const router = useRouter();
  const { isOffline, updateQuestStatus: syncUpdateQuestStatus } = useQuestSync();
  const {
    profile,
    isSleepMode,
    setIsSleepMode,
    quests,
    wishes,
    hasInitialSynced,
    generateRecurringInstances,
    updateQuestStatus: updateLocalQuestStatus,
    markStampViewed,
    awardAllClearBonus,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<'today' | 'tomorrow'>('today');
  const [questsList, setQuestsList] = useState<MapPin[]>([]);
  const [streakToast, setStreakToast] = useState<{ show: boolean; streak: number } | null>(null);
  const [showAllClearModal, setShowAllClearModal] = useState(false);
  const [activeStampQuest, setActiveStampQuest] = useState<RegisteredQuest | null>(null);
  const [isReminderSoundOn, setIsReminderSoundOn] = useState<boolean>(true);
  const [currentMinutesOfDay, setCurrentMinutesOfDay] = useState<number>(() => {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  });
  const [dismissedReminderIds, setDismissedReminderIds] = useState<Record<string, boolean>>({});
  const notifiedQuestKeysRef = useRef<Set<string>>(new Set());

  const streakInfo = calculateStreak(quests);
  const pendingCount = quests.filter((q) => q.status === 'pending').length;

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    if (hasInitialSynced) {
      generateRecurringInstances();
    }
    try {
      const saved = localStorage.getItem('adventure-reminder-sound');
      if (saved === 'off') setIsReminderSoundOn(false);
    } catch {
      // ignore storage errors
    }
  }, [hasInitialSynced, generateRecurringInstances]);

  // 15秒ごとに現在時刻（分）を更新して開始前リマインドをチェック
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setCurrentMinutesOfDay(now.getHours() * 60 + now.getMinutes());
    };
    updateClock();
    const timer = setInterval(updateClock, 15000);
    return () => clearInterval(timer);
  }, []);

  const getFormattedDate = (tab: 'today' | 'tomorrow') => {
    const d = new Date();
    if (tab === 'tomorrow') {
      d.setDate(d.getDate() + 1);
    }
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const date = d.getDate();
    const dayNames = ['日', '月', '火', '水', '木', '金', '土'];
    const day = dayNames[d.getDay()];
    return `${year}年${month}月${date}日 (${day})`;
  };

  useEffect(() => {
    if (!mounted) return;

    const getTargetDateStr = (tab: 'today' | 'tomorrow') => {
      const d = new Date();
      if (tab === 'tomorrow') {
        d.setDate(d.getDate() + 1);
      }
      return formatLocalDate(d);
    };

    const targetDate = getTargetDateStr(activeTab);
    const masterMap = new Map(quests.filter((q) => q.isRecurring).map((q) => [q.id, q]));

    const filtered: MapPin[] = quests
      .filter((q) => q.date === targetDate && !q.isRecurring && !isStaleRecurringTodo(q, masterMap))
      .map((q) => ({
        questId: q.id,
        title: q.title,
        type: q.type,
        status: q.status,
        difficulty: q.difficulty,
        isEventJudgmentDay: q.isEventJudgmentDay,
        bonusStars: q.bonusStars,
        time: q.time,
        stamp: q.stamp,
        goal: q.goal,
        location: q.location,
        reward: q.reward,
        notifyBeforeMinutes: q.notifyBeforeMinutes,
      }));

    filtered.sort((a, b) => {
      const timeA = parseQuestStartMinutes(a.time);
      const timeB = parseQuestStartMinutes(b.time);
      if (timeA !== null && timeB !== null) return timeA - timeB;
      if (timeA !== null && timeB === null) return -1;
      if (timeA === null && timeB !== null) return 1;
      return 0;
    });

    setQuestsList(filtered);
  }, [activeTab, quests, mounted]);

  // 今日の実際の進捗（お休みおよび不整合な繰り返しtodo以外で計算）
  const todayStr = getTodayLocalDateStr();
  const masterMapForToday = new Map(quests.filter((q) => q.isRecurring).map((q) => [q.id, q]));
  const todayActiveQuests = quests.filter(
    (q) =>
      q.date === todayStr &&
      !q.isRecurring &&
      q.status !== 'skipped' &&
      !isStaleRecurringTodo(q, masterMapForToday)
  );
  const todayCompletedOrPendingCount = todayActiveQuests.filter(
    (q) => q.status === 'completed' || q.status === 'pending'
  ).length;

  const getTabStarsProgress = () => {
    let earned = 0;
    let total = 0;
    questsList
      .filter((q) => q.status !== 'skipped')
      .forEach((q) => {
        const baseStars = q.difficulty;
        const bonus = q.isEventJudgmentDay ? (q.bonusStars ?? 5) : 0;
        const questTotal = baseStars + bonus;
        total += questTotal;
        if (q.status === 'completed') {
          earned += questTotal;
        }
      });
    return { earned, total };
  };
  const { earned: tabEarnedStars, total: tabTotalStars } = getTabStarsProgress();

  // 今日の獲得済み星数（AllClearModal用）
  const todayEarnedStars = todayActiveQuests
    .filter((q) => q.status === 'completed')
    .reduce((sum, q) => sum + q.difficulty + (q.isEventJudgmentDay ? (q.bonusStars ?? 5) : 0), 0);

  // ご褒美ゲージ用：100%達成済み、または達成に最も近い貯金中アイテムを取得
  const readyWish = wishes.find(
    (w) => w.status === 'saving' && w.allocated_stars >= w.required_stars
  );
  const nearestWish = wishes
    .filter((w) => w.status === 'saving' && w.allocated_stars < w.required_stars)
    .sort(
      (a, b) =>
        b.allocated_stars / b.required_stars - a.allocated_stars / a.required_stars
    )[0];

  // 開始時刻が近い「今日の未完了ミッション」を算出
  const upcomingReminder = (() => {
    const candidates = quests
      .filter((q) => {
        if (q.date !== todayStr || q.isRecurring || q.status !== 'todo') return false;
        if (isStaleRecurringTodo(q, masterMapForToday)) return false;
        if (q.notifyBeforeMinutes === 0 || dismissedReminderIds[q.id]) return false;
        const startMin = parseQuestStartMinutes(q.time);
        if (startMin === null) return false;
        const windowMin = q.notifyBeforeMinutes ?? 5;
        const diff = startMin - currentMinutesOfDay;
        return diff >= -5 && diff <= windowMin;
      })
      .map((q) => {
        const startMin = parseQuestStartMinutes(q.time)!;
        return { quest: q, diffMinutes: startMin - currentMinutesOfDay };
      })
      .sort((a, b) => a.diffMinutes - b.diffMinutes);

    return candidates[0] || null;
  })();

  // リマインド時刻に入ったらチャイム＆ブラウザ通知を1回だけ発火
  useEffect(() => {
    if (!mounted || !upcomingReminder || !isReminderSoundOn) return;
    const { quest, diffMinutes } = upcomingReminder;
    const key = `${todayStr}_${quest.id}`;
    if (notifiedQuestKeysRef.current.has(key)) return;

    notifiedQuestKeysRef.current.add(key);
    playGentleChime();
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([50, 40, 50]);
    }
    const bodyText =
      diffMinutes > 0
        ? `あと${diffMinutes}分で「${quest.title}」の時間だよ！（★${quest.difficulty}）`
        : `「${quest.title}」のスタート時間だよ！やってみよう！`;
    sendLocalBrowserNotification('⏰ もうすぐミッション！', bodyText);
  }, [mounted, upcomingReminder, isReminderSoundOn, todayStr]);

  const handleToggleReminderSound = async () => {
    const next = !isReminderSoundOn;
    setIsReminderSoundOn(next);
    try {
      localStorage.setItem('adventure-reminder-sound', next ? 'on' : 'off');
    } catch {
      // ignore storage errors
    }
    if (next) {
      playGentleChime();
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
        try {
          await Notification.requestPermission();
        } catch {
          // ignore permission errors
        }
      }
    }
  };

  useEffect(() => {
    if (profile && profile.is_sleep_mode) {
      setIsSleepMode(true);
    } else {
      setIsSleepMode(false);
    }
  }, [profile?.is_sleep_mode, setIsSleepMode]);

  useEffect(() => {
    if (!mounted) return;
    const unviewedQuest = quests.find(
      (q) => q.status === 'completed' && q.stamp && q.stampViewed === false
    );
    if (unviewedQuest && !activeStampQuest) {
      setActiveStampQuest(unviewedQuest);
    }
  }, [quests, mounted, activeStampQuest]);

  const handlePinSelect = (questId: string) => {
    router.push(`/quest/${questId}`);
  };

  const handleComplete = async (questId: string) => {
    try {
      const currentTodayStr = getTodayLocalDateStr();
      const targetQuest = quests.find((q) => q.id === questId);
      const isTodayQuest = targetQuest?.date === currentTodayStr;

      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([30, 40, 50]);
      }

      const remainingTodoToday = quests.filter(
        (q) =>
          q.date === currentTodayStr &&
          !q.isRecurring &&
          q.id !== questId &&
          q.status === 'todo' &&
          !isStaleRecurringTodo(q, masterMapForToday)
      ).length;

      const isFinishingToday = isTodayQuest && remainingTodoToday === 0;

      if (isFinishingToday) {
        awardAllClearBonus(currentTodayStr);
        const nextStreak = streakInfo.isTodayCompleted
          ? streakInfo.currentStreak
          : streakInfo.currentStreak + 1;
        confetti({
          particleCount: 140,
          spread: 90,
          origin: { y: 0.5 },
          colors: ['#FF6B6B', '#FFA500', '#FFD700', '#48CFAD', '#5D9CEC'],
        });
        setStreakToast({ show: true, streak: nextStreak });
        setTimeout(() => setStreakToast(null), 4000);
        setTimeout(() => {
          setShowAllClearModal(true);
        }, 500);
      } else {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#FFCE54', '#48CFAD', '#5D9CEC'],
        });
      }

      updateLocalQuestStatus(questId, 'pending');
      await syncUpdateQuestStatus(questId, 'pending', currentTodayStr);
    } catch (err) {
      console.error('完了報告エラー:', err);
    }
  };

  if (isSleepMode) {
    return <CampView />;
  }

  if (!mounted) return null;

  return (
    <div className="flex-1 flex flex-col h-[100dvh] overflow-hidden bg-background-light relative">
      {/* 上部ヘッダー（情報過多を減らし見やすく整理） */}
      <header className="bg-white border-b border-gray-100 z-20 shadow-xs ios-safe-top">
        {/* 1行目: プロフィール + ストリーク + 保護者/グラフ */}
        <div className="px-3.5 pb-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-indigo-500 flex items-center justify-center font-black text-white text-sm shadow-xs flex-shrink-0">
              {profile?.display_name?.[0] || '礼'}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-xs font-black text-text-main leading-tight truncate">
                  {profile?.display_name || '礼'}の予定
                </h1>
                {isOffline && (
                  <span className="flex items-center text-[9px] text-orange-600 font-bold bg-orange-50 px-1.5 py-0.2 rounded-full border border-orange-200">
                    <WifiOff className="w-2.5 h-2.5 mr-0.5" />
                    オフライン
                  </span>
                )}
              </div>
              <p className="text-[10px] font-bold text-text-muted mt-0.5">
                {getFormattedDate(activeTab)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <StreakBadge streakInfo={streakInfo} compact />

            {/* 成長グラフ */}
            <button
              onClick={() => router.push('/analytics')}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-purple-50 hover:bg-purple-100 active:scale-95 transition-all border border-purple-200"
              title="成長グラフ"
            >
              <TrendingUp className="w-4 h-4 text-purple-600" />
            </button>

            {/* 親ダッシュボード */}
            <button
              onClick={() => router.push('/dashboard')}
              className="relative w-8 h-8 flex items-center justify-center rounded-full bg-blue-50 hover:bg-blue-100 active:scale-95 transition-all border border-blue-200"
              title="親ダッシュボード"
            >
              <Shield className="w-4 h-4 text-quest-mission" />
              {pendingCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[8px] font-black min-w-[15px] h-[15px] px-0.5 rounded-full flex items-center justify-center animate-bounce shadow-xs">
                  {pendingCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* 2行目: 今日の進捗バー＆通知スイッチ＆保有星数 */}
        <div className="px-3.5 pb-2 flex items-center gap-1.5">
          <div className="flex items-center gap-1 bg-yellow-50 border border-yellow-200 px-2 py-0.5 rounded-full">
            <span className="text-[10px] font-bold text-yellow-800">
              {activeTab === 'today' ? '今日:' : '明日:'}
            </span>
            <Star className="w-3 h-3 text-yellow-500 fill-yellow-400" />
            <span className="font-black text-yellow-800 text-[11px]">
              {tabEarnedStars} / {tabTotalStars}
            </span>
          </div>

          <button
            type="button"
            onClick={handleToggleReminderSound}
            className={`flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold active:scale-95 transition-all ${
              isReminderSoundOn
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-gray-50 border-gray-200 text-gray-400'
            }`}
            title="開始前のお知らせ音・通知のON/OFF"
          >
            {isReminderSoundOn ? (
              <Bell className="w-3 h-3 text-amber-500" />
            ) : (
              <BellOff className="w-3 h-3 text-gray-400" />
            )}
            <span>{isReminderSoundOn ? 'お知らせON' : 'OFF'}</span>
          </button>

          <div className="flex-1" />

          <button
            type="button"
            onClick={() => router.push('/wishes')}
            className="flex items-center gap-1 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2 py-0.5 rounded-full active:scale-95 transition-all"
          >
            <span className="text-[10px] font-bold text-blue-700">もち星:</span>
            <Star className="w-3 h-3 text-blue-500 fill-blue-400" />
            <span className="font-black text-blue-800 text-[11px]">
              {profile?.total_stars ?? 12}
            </span>
          </button>
        </div>

        {/* ご褒美ゲージ（目標の可視化でモチベーション直結） */}
        {(readyWish || nearestWish) && (
          <div className="px-3.5 pb-2">
            {readyWish ? (
              <button
                type="button"
                onClick={() => router.push('/wishes')}
                className="w-full flex items-center justify-between gap-2 bg-gradient-to-r from-rose-500 to-pink-500 text-white px-3 py-1.5 rounded-xl shadow-xs active:scale-[0.99] transition-all"
              >
                <span className="text-[11px] font-black flex items-center gap-1.5 truncate">
                  <Gift className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">「{readyWish.title}」交換できるよ！🎁</span>
                </span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            ) : nearestWish ? (
              <button
                type="button"
                onClick={() => router.push('/wishes')}
                className="w-full bg-amber-50/90 hover:bg-amber-100/80 border border-amber-200/80 px-3 py-1.5 rounded-xl flex items-center gap-2.5 transition-all active:scale-[0.99]"
              >
                <span className="text-xs shrink-0">🎯</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-[10px] font-black text-amber-900 mb-0.5 gap-2">
                    <span className="truncate">「{nearestWish.title}」まで</span>
                    <span className="shrink-0 text-amber-700">
                      あと★{Math.max(0, nearestWish.required_stars - nearestWish.allocated_stars)}個
                    </span>
                  </div>
                  <div className="w-full bg-white h-1.5 rounded-full overflow-hidden border border-amber-200/70">
                    <div
                      className="h-full bg-gradient-to-r from-amber-400 to-yellow-400 rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            (nearestWish.allocated_stars / nearestWish.required_stars) * 100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              </button>
            ) : null}
          </div>
        )}
      </header>

      {/* ストリーク更新のトースト祝賀バナー */}
      {streakToast?.show && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-sm bg-gradient-to-r from-orange-500 via-amber-500 to-red-500 text-white p-4 rounded-3xl shadow-2xl shadow-orange-300/60 flex items-center gap-3 animate-in fade-in slide-in-from-top duration-300 border border-orange-200">
          <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-xs flex items-center justify-center shrink-0">
            <Flame className="w-7 h-7 fill-white text-white animate-bounce" />
          </div>
          <div>
            <div className="text-xs font-bold text-orange-100 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> 連続記録更新！
            </div>
            <div className="text-base font-black tracking-tight">
              🔥 {streakToast.streak}日連続達成！すごい！
            </div>
            <p className="text-[11px] text-orange-100 font-medium">
              今日のミッションをやり切ったね！明日も続けよう！
            </p>
          </div>
        </div>
      )}

      {/* サブヘッダー（今日・明日のタブ切り替え） */}
      <div className="bg-white px-3.5 py-1.5 flex border-b border-gray-100 z-10">
        <div className="flex bg-gray-100 rounded-full p-0.5 w-full">
          <button
            onClick={() => setActiveTab('today')}
            className={`flex-1 text-center font-black text-xs py-1 rounded-full transition-all ${
              activeTab === 'today'
                ? 'bg-white text-quest-mission shadow-xs'
                : 'text-text-muted hover:text-text-main'
            }`}
          >
            今日のミッション
          </button>
          <button
            onClick={() => setActiveTab('tomorrow')}
            className={`flex-1 text-center font-black text-xs py-1 rounded-full transition-all ${
              activeTab === 'tomorrow'
                ? 'bg-white text-quest-mission shadow-xs'
                : 'text-text-muted hover:text-text-main'
            }`}
          >
            明日の予定
          </button>
        </div>
      </div>

      {/* 開始前リマインドバナー（アプリ起動中の即時アクション促し） */}
      {activeTab === 'today' && upcomingReminder && (
        <div className="px-3.5 pt-2.5 bg-background-light">
          <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white rounded-2xl p-3 shadow-md shadow-orange-200/60 flex items-center justify-between gap-2 animate-in fade-in slide-in-from-top-1 duration-200">
            <button
              type="button"
              onClick={() => router.push(`/quest/${upcomingReminder.quest.id}`)}
              className="flex items-center gap-2.5 flex-1 min-w-0 text-left"
            >
              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0 animate-bounce">
                <AlarmClock className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-black text-amber-100 block leading-tight">
                  {upcomingReminder.diffMinutes > 0
                    ? `⏰ あと ${upcomingReminder.diffMinutes}分 でスタート！`
                    : '⏰ いまスタートの時間だよ！'}
                </span>
                <p className="text-xs font-black break-words leading-snug">
                  {upcomingReminder.quest.title}（★{upcomingReminder.quest.difficulty}）
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => router.push(`/quest/${upcomingReminder.quest.id}`)}
                className="px-2.5 py-1.5 bg-white text-orange-600 text-[11px] font-black rounded-xl shadow-xs active:scale-95 transition-transform"
              >
                始める ▶
              </button>
              <button
                type="button"
                onClick={() =>
                  setDismissedReminderIds((prev) => ({
                    ...prev,
                    [upcomingReminder.quest.id]: true,
                  }))
                }
                className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center justify-center"
                title="閉じる"
              >
                ×
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ミッションリスト */}
      <QuestList
        pins={questsList}
        isToday={activeTab === 'today'}
        onPinSelect={handlePinSelect}
        onComplete={handleComplete}
        onShowAllClear={() => {
          const currentTodayStr = getTodayLocalDateStr();
          awardAllClearBonus(currentTodayStr);
          setShowAllClearModal(true);
        }}
        onStampClick={(questId) => {
          const target = quests.find((q) => q.id === questId);
          if (target) {
            setActiveStampQuest(target);
          }
        }}
      />

      {/* 子ども画面共通ボトムバー */}
      <ChildBottomNav />

      {/* 全クリ達成祝賀モーダル */}
      <AllClearModal
        isOpen={showAllClearModal}
        onClose={() => setShowAllClearModal(false)}
        completedCount={todayCompletedOrPendingCount}
        earnedStars={todayEarnedStars}
        streakCount={
          streakInfo.isTodayCompleted
            ? streakInfo.currentStreak
            : streakInfo.currentStreak + 1
        }
        userName={profile?.display_name || '礼'}
      />

      {/* 親からのスタンプ受け取りモーダル */}
      {activeStampQuest && (
        <StampReceivedModal
          isOpen={Boolean(activeStampQuest)}
          onClose={() => {
            if (activeStampQuest) {
              markStampViewed(activeStampQuest.id);
              setActiveStampQuest(null);
            }
          }}
          questTitle={activeStampQuest.title}
          stampText={activeStampQuest.stamp || '💮 たいへんよくできました'}
          earnedStars={
            activeStampQuest.difficulty +
            (activeStampQuest.isEventJudgmentDay ? (activeStampQuest.bonusStars ?? 5) : 0)
          }
        />
      )}
    </div>
  );
}
