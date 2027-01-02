'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { type MapPin } from '@/types';
import {
  Check,
  Hourglass,
  Star,
  Clock,
  Sparkles,
  Edit,
  Zap,
  Repeat,
  Crown,
  Flame,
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

  // 表示順: 未完了(todo)を最優先で上段に、確認まち(pending)をその次、達成済み・お休みを下に配置
  const todoPins = pins.filter((p) => p.status === 'todo');
  const pendingPins = pins.filter((p) => p.status === 'pending');
  const activeGridPins = [...todoPins, ...pendingPins];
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
        <div className="w-6 h-6 rounded-lg bg-gray-200 text-gray-500 flex items-center justify-center text-xs flex-shrink-0">
          🍵
        </div>
      );
    }
    if (pin.isEventJudgmentDay || pin.type === 'event') {
      return (
        <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-xs flex-shrink-0">
          <Crown className="w-3.5 h-3.5 fill-white" />
        </div>
      );
    }
    if (pin.type === 'routine') {
      return (
        <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-emerald-400 to-teal-500 text-white flex items-center justify-center shadow-xs flex-shrink-0">
          <Repeat className="w-3.5 h-3.5 stroke-[2.5px]" />
        </div>
      );
    }
    return (
      <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-500 text-white flex items-center justify-center shadow-xs flex-shrink-0">
        <Zap className="w-3.5 h-3.5 fill-white" />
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
      'bg-white border-gray-200/80 hover:border-blue-300 shadow-xs';
    if (isSpotlight) {
      cardBgClass = isEventJudgmentDay
        ? 'bg-gradient-to-br from-amber-50 via-white to-yellow-50/80 border-amber-400 shadow-md ring-2 ring-amber-200/70'
        : 'bg-gradient-to-br from-blue-50/90 via-white to-indigo-50/60 border-blue-400 shadow-md ring-2 ring-blue-200/70';
    } else if (isEventJudgmentDay) {
      cardBgClass =
        'bg-gradient-to-br from-amber-50/80 to-yellow-50/80 border-amber-200 hover:border-amber-300 shadow-xs';
    }

    if (status === 'skipped') {
      cardBgClass = 'bg-gray-100/90 border-gray-200 opacity-70';
    } else if (status === 'pending') {
      cardBgClass = 'bg-amber-50/50 border-amber-200/90 shadow-xs';
    } else if (status === 'completed') {
      cardBgClass = 'bg-white/90 border-yellow-300/80 shadow-xs';
    }

    return (
      <div
        key={questId}
        onClick={() => onPinSelect(questId)}
        className={`flex flex-col justify-between gap-2 p-2.5 rounded-2xl border-2 transition-all relative cursor-pointer active:scale-[0.98] ${cardBgClass}`}
      >
        {status === 'completed' && (
          <Sparkles className="absolute -top-1.5 -right-1 w-4 h-4 text-yellow-500 animate-bounce" />
        )}

        {/* 上段: アイコン・バッジ・星数 */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1 min-w-0">
              {renderQuestIcon(pin)}
              {isSpotlight ? (
                <span className="inline-flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded-full bg-gradient-to-r from-orange-500 to-red-500 text-white shadow-xs shrink-0">
                  <Flame className="w-2.5 h-2.5 fill-white" />
                  <span>いま</span>
                </span>
              ) : isEventJudgmentDay && status !== 'skipped' ? (
                <span className="inline-flex items-center gap-0.5 text-[9px] font-extrabold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded-full border border-amber-200 shrink-0">
                  特別+{bonusStars ?? 5}★
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              {Array.from({ length: difficulty }).map((_, i) => (
                <Star
                  key={i}
                  className={`w-2.5 h-2.5 ${
                    status === 'skipped'
                      ? 'text-gray-300 fill-gray-300'
                      : 'text-yellow-400 fill-yellow-400'
                  }`}
                />
              ))}
              {isEventJudgmentDay && status !== 'skipped' && (
                <span className="text-[9px] font-black text-amber-600 ml-0.5">
                  +{bonusStars ?? 5}
                </span>
              )}
            </div>
          </div>

          {/* 時間・通知バッジ（1行にコンパクト表示） */}
          <div className="flex flex-wrap items-center gap-1">
            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-text-muted bg-gray-100/80 px-1.5 py-0.5 rounded-md leading-tight">
              <Clock className="w-2.5 h-2.5 text-gray-400 shrink-0" />
              <span>{time || 'いつでも'}</span>
            </span>

            {status === 'todo' && time && notifyBeforeMinutes && notifyBeforeMinutes > 0 ? (
              <span className="inline-flex items-center gap-0.5 text-[9px] font-extrabold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-md border border-amber-200">
                <Bell className="w-2.5 h-2.5 text-amber-500" />
                {notifyBeforeMinutes}分
              </span>
            ) : null}
          </div>

          {/* ミッションタイトル全文表示（折り返し・見切れなし） */}
          <h3
            className={`font-black leading-snug break-words ${
              isSpotlight ? 'text-[13.5px] text-gray-900' : 'text-[13px] text-text-main'
            }`}
          >
            {title}
          </h3>

          {/* スポットライト時のみ目標を表示 */}
          {isSpotlight && goal && (
            <p className="text-[10px] font-bold text-blue-700 leading-snug break-words">
              🎯 {goal}
            </p>
          )}

          {/* スタンプ受け取り済みピル */}
          {stamp && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onStampClick?.(questId);
              }}
              className="inline-flex items-center gap-1 text-[10px] font-black text-amber-900 bg-amber-100/95 hover:bg-amber-200 px-2 py-0.5 rounded-lg border border-amber-300 active:scale-95 transition-transform break-words text-left"
              title="スタンプを見る"
            >
              {stamp}
            </button>
          )}
        </div>

        {/* 下段: アクションエリア */}
        <div className="pt-0.5">
          {status === 'todo' && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  router.push(`/quest/new?edit=${questId}`);
                }}
                className="flex items-center justify-center w-8 h-8 border border-gray-200 bg-white hover:bg-gray-50 text-text-muted hover:text-text-main rounded-xl transition-all flex-shrink-0 active:scale-95"
                title="予定を変更する"
              >
                <Edit className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onComplete) {
                    onComplete(questId);
                  } else {
                    onPinSelect(questId);
                  }
                }}
                className={`flex-1 flex items-center justify-center gap-1 py-2 px-2 text-white text-xs font-black rounded-xl shadow-xs active:scale-95 transition-transform ${
                  isSpotlight
                    ? 'bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700'
                    : 'bg-quest-mission hover:bg-blue-600'
                }`}
                title="完了して親に報告する"
              >
                <Check className="w-3.5 h-3.5 stroke-[3px]" />
                <span>できた！</span>
              </button>
            </div>
          )}

          {status === 'pending' && (
            <div className="w-full flex items-center justify-center gap-1 py-1.5 px-2 bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-black rounded-xl animate-pulse">
              <Hourglass className="w-3 h-3 shrink-0" />
              <span>お返事まち</span>
            </div>
          )}

          {status === 'completed' && (
            <div className="w-full flex items-center justify-center gap-1 py-1.5 px-2 bg-gradient-to-r from-yellow-400 to-amber-400 text-white text-[11px] font-black rounded-xl shadow-xs">
              <Check className="w-3.5 h-3.5 stroke-[3px]" />
              <span>クリア！</span>
            </div>
          )}

          {status === 'skipped' && (
            <div className="w-full flex items-center justify-center gap-1 py-1.5 px-2 bg-gray-200 text-gray-600 text-[11px] font-bold rounded-xl">
              <span>お休み</span>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar px-3 py-2.5 pb-24 space-y-2.5 bg-background-light">
      {/* 全クリ達成祝賀バナー（今日のタブのみ） */}
      {isAllCompleted && (
        <div className="bg-gradient-to-r from-amber-400 via-orange-400 to-yellow-400 p-3 rounded-2xl text-white shadow-md shadow-amber-200/50 flex items-center justify-between gap-2 animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center text-lg shadow-inner shrink-0">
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
              className="px-3 py-1.5 bg-white text-orange-600 font-extrabold text-[11px] rounded-xl shadow-sm active:scale-95 transition-transform hover:bg-orange-50 shrink-0"
            >
              全クリ演出 ✨
            </button>
          )}
        </div>
      )}

      {/* アクティブなミッション（未完了を先頭に、確認待ちを含めて2列グリッド） */}
      {activeGridPins.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5 items-stretch">
          {activeGridPins.map(renderCard)}
        </div>
      )}

      {/* クリア済み・お休みのミッション（2列グリッド） */}
      {doneOrSkippedPins.length > 0 && (
        <div className="pt-1 space-y-2">
          <div className="flex items-center gap-2 px-1">
            <span className="text-[11px] font-black text-gray-400 tracking-wide">
              🏆 クリア済み・お休み ({doneOrSkippedPins.length})
            </span>
            <div className="flex-1 h-px bg-gray-200/80" />
          </div>
          <div className="grid grid-cols-2 gap-2.5 items-stretch">
            {doneOrSkippedPins.map(renderCard)}
          </div>
        </div>
      )}
    </div>
  );
}
