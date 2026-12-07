'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { type MapPin } from '@/types';
import {
  Check,
  Hourglass,
  Star,
  Gift,
  Clock,
  Sparkles,
  Edit,
  Zap,
  Repeat,
  Crown,
  Flame,
  Play,
  Bell,
} from 'lucide-react';

interface QuestListProps {
  pins: MapPin[];
  isToday?: boolean;
  onPinSelect: (questId: string) => void;
  onComplete?: (questId: string) => void;
  onShowAllClear?: () => void;
  onStampClick?: (questId: string) => void;
}

export default function QuestList({
  pins,
  isToday = true,
  onPinSelect,
  onComplete,
  onShowAllClear,
  onStampClick,
}: QuestListProps) {
  const router = useRouter();

  // お休み以外の予定で全クリ判定（今日のタブのみ）
  const activePins = pins.filter((p) => p.status !== 'skipped');
  const isAllCompleted =
    isToday &&
    activePins.length > 0 &&
    activePins.every((p) => p.status === 'completed' || p.status === 'pending');

  // 未完了（todo）のうち先頭のミッションを「いまのミッション」として強調
  const nextTodoId = pins.find((p) => p.status === 'todo')?.questId;

  // 表示順: 未完了・確認待ちを上、達成済み・お休みを下に配置して「次にやること」へ視線を集中
  const pendingOrTodoPins = pins.filter(
    (p) => p.status === 'todo' || p.status === 'pending'
  );
  const doneOrSkippedPins = pins.filter(
    (p) => p.status === 'completed' || p.status === 'skipped'
  );

  if (pins.length === 0) {
    return (
      <div className="flex-1 flex flex-col justify-center items-center p-8 pb-24 text-center bg-background-light">
        <div className="w-16 h-16 bg-blue-50 border border-blue-100 rounded-2xl flex items-center justify-center mb-3 text-3xl shadow-xs">
          🗺️
        </div>
        <p className="text-sm font-black text-text-main">
          {isToday ? '今日のミッションはありません' : '明日のミッションはまだありません'}
        </p>
        <p className="text-xs text-text-muted mt-1 font-medium">
          下の「ついか」から新しいミッションを入れよう！
        </p>
      </div>
    );
  }

  const renderQuestIcon = (pin: MapPin) => {
    if (pin.status === 'skipped') {
      return (
        <div className="w-9 h-9 rounded-xl bg-gray-200 text-gray-500 flex items-center justify-center text-base flex-shrink-0">
          🍵
        </div>
      );
    }
    if (pin.isEventJudgmentDay || pin.type === 'event') {
      return (
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-xs flex-shrink-0">
          <Crown className="w-4 h-4 fill-white" />
        </div>
      );
    }
    if (pin.type === 'routine') {
      return (
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white flex items-center justify-center shadow-xs flex-shrink-0">
          <Repeat className="w-4 h-4 stroke-[2.5px]" />
        </div>
      );
    }
    return (
      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-500 text-white flex items-center justify-center shadow-xs flex-shrink-0">
        <Zap className="w-4 h-4 fill-white" />
      </div>
    );
  };

  const renderCard = (pin: MapPin) => {
    const {
      questId,
      title,
      status,
      difficulty,
      isEventJudgmentDay,
      bonusStars,
      time,
      stamp,
      goal,
      notifyBeforeMinutes,
    } = pin;

    const isSpotlight = isToday && questId === nextTodoId;

    let cardBgClass =
      'bg-white border-gray-100 hover:border-blue-200 shadow-xs';
    if (isSpotlight) {
      cardBgClass = isEventJudgmentDay
        ? 'bg-gradient-to-br from-amber-50 via-white to-yellow-50/70 border-amber-400 border-l-[6px] border-l-amber-500 shadow-md ring-2 ring-amber-200/60'
        : 'bg-gradient-to-br from-blue-50/90 via-white to-indigo-50/50 border-blue-400 border-l-[6px] border-l-quest-mission shadow-md ring-2 ring-blue-200/60';
    } else if (isEventJudgmentDay) {
      cardBgClass =
        'bg-gradient-to-r from-amber-50/80 to-yellow-50/80 border-amber-200 hover:border-amber-300 shadow-xs';
    }

    if (status === 'skipped') {
      cardBgClass = 'bg-gray-100/90 border-gray-200 opacity-65';
    } else if (status === 'completed') {
      cardBgClass =
        'bg-white/85 border-yellow-200/80 shadow-xs';
    }

    let actionButton = (
      <button
        onClick={(e) => {
          e.stopPropagation();
          if (onComplete) {
            onComplete(questId);
          } else {
            onPinSelect(questId);
          }
        }}
        className={`flex items-center gap-1 px-3 py-2 text-white text-xs font-black rounded-xl shadow-sm active:scale-95 transition-transform ${
          isSpotlight
            ? 'bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 px-3.5 py-2'
            : 'bg-quest-mission hover:bg-blue-600'
        }`}
        title="完了して親に報告する"
      >
        <Check className="w-4 h-4 stroke-[3px]" />
        <span>できた！</span>
      </button>
    );

    if (status === 'pending') {
      actionButton = (
        <div className="flex items-center gap-1 px-2.5 py-1.5 bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-black rounded-xl animate-pulse flex-shrink-0">
          <Hourglass className="w-3.5 h-3.5" />
          <span>お返事まち</span>
        </div>
      );
    } else if (status === 'completed') {
      actionButton = (
        <div className="flex items-center gap-1 px-3 py-1.5 bg-gradient-to-r from-yellow-400 to-amber-400 text-white text-xs font-black rounded-xl shadow-xs flex-shrink-0">
          <Check className="w-3.5 h-3.5 stroke-[3px]" />
          <span>クリア！</span>
        </div>
      );
    } else if (status === 'skipped') {
      actionButton = (
        <div className="flex items-center gap-1 px-2.5 py-1.5 bg-gray-300 text-gray-600 text-[11px] font-bold rounded-xl flex-shrink-0">
          <span>お休み</span>
        </div>
      );
    }

    return (
      <div
        key={questId}
        onClick={() => onPinSelect(questId)}
        className={`flex flex-col p-3 rounded-2xl border-2 transition-all relative cursor-pointer active:scale-[0.99] ${cardBgClass}`}
      >
        {status === 'completed' && (
          <Sparkles className="absolute -top-2 -right-1 w-4 h-4 text-yellow-500 animate-bounce" />
        )}

        {/* スポットライト専用ラベル（「いまのミッション！」） */}
        {isSpotlight && (
          <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-blue-100/80">
            <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-gradient-to-r from-orange-500 to-red-500 text-white shadow-xs">
              <Flame className="w-3 h-3 fill-white" />
              いまのミッション！
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-600">
              <Play className="w-3 h-3 fill-blue-500" />
              タップで挑戦・タイマー
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2.5">
          {/* 左側＆中央の情報エリア */}
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            {renderQuestIcon(pin)}

            <div className="space-y-0.5 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1">
                {isEventJudgmentDay && status !== 'skipped' && (
                  <span className="flex items-center gap-0.5 text-[9px] font-extrabold text-amber-800 bg-amber-100/90 px-1.5 py-0.5 rounded-full border border-amber-200">
                    <Sparkles className="w-2.5 h-2.5 text-amber-600 fill-amber-500" />
                    特別 +{bonusStars ?? 5}★
                  </span>
                )}

                <span className="flex items-center gap-0.5 text-[9px] font-extrabold text-text-muted bg-gray-50 px-1.5 py-0.5 rounded-full border border-gray-200">
                  <Clock className="w-2.5 h-2.5 text-gray-400" />
                  {time || 'いつでも'}
                </span>

                {status === 'todo' && time && notifyBeforeMinutes && notifyBeforeMinutes > 0 ? (
                  <span className="flex items-center gap-0.5 text-[9px] font-extrabold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-full border border-amber-200">
                    <Bell className="w-2.5 h-2.5 text-amber-500" />
                    {notifyBeforeMinutes}分前
                  </span>
                ) : null}

                {stamp && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onStampClick?.(questId);
                    }}
                    className="flex items-center gap-1 text-[9px] font-black text-amber-900 bg-amber-100/95 hover:bg-amber-200 px-2 py-0.5 rounded-full border border-amber-300 active:scale-95 transition-transform"
                    title="スタンプを見る"
                  >
                    {stamp}
                  </button>
                )}
              </div>

              <h3
                className={`font-black leading-snug truncate ${
                  isSpotlight ? 'text-[15px] text-gray-900' : 'text-sm text-text-main'
                }`}
              >
                {title}
              </h3>

              {/* スポットライト時のみ目標をチラ見せ */}
              {isSpotlight && goal && (
                <p className="text-[11px] font-bold text-blue-700 truncate">
                  🎯 {goal}
                </p>
              )}

              {/* 難易度(星数) */}
              <div className="flex items-center gap-0.5 pt-0.5">
                {Array.from({ length: difficulty }).map((_, i) => (
                  <Star
                    key={i}
                    className={`w-3 h-3 ${
                      status === 'skipped'
                        ? 'text-gray-300 fill-gray-300'
                        : 'text-yellow-400 fill-yellow-400'
                    }`}
                  />
                ))}
                {isEventJudgmentDay && status !== 'skipped' && (
                  <span className="text-[9px] font-black text-amber-600 ml-1 flex items-center gap-0.5">
                    <Gift className="w-2.5 h-2.5" />
                    +{bonusStars ?? 5}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 右側のアクションエリア */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {status === 'todo' && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  router.push(`/quest/new?edit=${questId}`);
                }}
                className="flex items-center justify-center w-8 h-8 border border-gray-200 bg-white hover:bg-gray-50 text-text-muted hover:text-text-main rounded-xl transition-all flex-shrink-0 active:scale-95"
                title="予定を変更する"
              >
                <Edit className="w-3.5 h-3.5" />
              </button>
            )}
            {actionButton}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar px-3.5 py-3 pb-24 space-y-2.5 bg-background-light">
      {/* 全クリ達成祝賀バナー（今日のタブのみ） */}
      {isAllCompleted && (
        <div className="bg-gradient-to-r from-amber-400 via-orange-400 to-yellow-400 p-3.5 rounded-2xl text-white shadow-md shadow-amber-200/50 flex items-center justify-between gap-2 animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center text-xl shadow-inner shrink-0">
              👑
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-black text-amber-100 flex items-center gap-1 tracking-wide">
                <Sparkles className="w-3 h-3" /> ALL CLEAR!!
              </span>
              <h3 className="text-xs sm:text-sm font-black tracking-tight text-white truncate">
                今日のミッション完全クリア！🎉
              </h3>
            </div>
          </div>
          {onShowAllClear && (
            <button
              onClick={onShowAllClear}
              className="px-3 py-2 bg-white text-orange-600 font-extrabold text-[11px] rounded-xl shadow-sm active:scale-95 transition-transform hover:bg-orange-50 shrink-0"
            >
              全クリ演出 ✨
            </button>
          )}
        </div>
      )}

      {/* アクティブなミッション（未完了・確認待ち） */}
      {pendingOrTodoPins.length > 0 && (
        <div className="space-y-2.5">{pendingOrTodoPins.map(renderCard)}</div>
      )}

      {/* クリア済み・お休みのミッション */}
      {doneOrSkippedPins.length > 0 && (
        <div className="pt-2 space-y-2">
          <div className="flex items-center gap-2 px-1">
            <span className="text-[11px] font-black text-gray-400 tracking-wide">
              🏆 クリア済み・お休み ({doneOrSkippedPins.length})
            </span>
            <div className="flex-1 h-px bg-gray-200/80" />
          </div>
          <div className="space-y-2">{doneOrSkippedPins.map(renderCard)}</div>
        </div>
      )}
    </div>
  );
}
