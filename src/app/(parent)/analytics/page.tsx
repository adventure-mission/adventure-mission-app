'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/store/useAppStore';
import { ArrowLeft, TrendingUp, BookOpen, Star, Sparkles, Smile, Printer, ShieldAlert, Flame } from 'lucide-react';
import { calculateStreak } from '@/lib/streak';
import DiaryCalendar from '@/components/common/DiaryCalendar';
import { formatLocalDate } from '@/lib/dateUtils';

export default function AnalyticsPage() {
  const router = useRouter();
  const { quests, diaries } = useAppStore();
  const [mounted, setMounted] = useState(false);
  const [timeRange, setTimeRange] = useState<'1week' | '1month' | '3months'>('1month');

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  const getDaysCount = () => {
    if (timeRange === '1month') return 30;
    if (timeRange === '3months') return 90;
    return 7;
  };

  const getPastDays = (days: number) => {
    const arr: string[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      arr.push(formatLocalDate(d));
    }
    return arr;
  };

  const pastDays = getPastDays(getDaysCount());

  const emotionScores: Record<string, number> = {
    happy: 5, good: 4, sad: 3, tired: 2, angry: 1
  };
  const emotionEmojis: Record<string, string> = {
    happy: '😆', good: '🙂', sad: '😢', tired: '🥱', angry: '😡'
  };

  // 日ごとのデータ集計
  const dailyData = pastDays.map((dateStr, idx) => {
    const parts = dateStr.split('-');
    const month = parseInt(parts[1], 10);
    const day = parseInt(parts[2], 10);

    // グラフ途中の月の変わり目かどうか（前の日と月が違う場合）
    const prevDateStr = idx > 0 ? pastDays[idx - 1] : null;
    const prevMonth = prevDateStr ? parseInt(prevDateStr.split('-')[1], 10) : null;
    const isMonthStart = prevMonth !== null && prevMonth !== month;

    const dayQuests = quests.filter((q) => q.date === dateStr && q.status === 'completed');
    const starCount = dayQuests.reduce((sum, q) => {
      return sum + q.difficulty + (q.isEventJudgmentDay ? (q.bonusStars ?? 5) : 0);
    }, 0);

    const dayDiary = diaries.find((d) => d.date === dateStr);
    const emotionScore = dayDiary ? (emotionScores[dayDiary.emotion] ?? 4) : 4;
    const emotionEmoji = dayDiary ? (emotionEmojis[dayDiary.emotion] ?? '') : '';

    // 1週間の場合は「曜日付き」、それ以外は「日のみ」
    let axisLabel = `${day}`;
    if (timeRange === '1week') {
      const year = parseInt(parts[0], 10);
      const dayNames = ['日', '月', '火', '水', '木', '金', '土'];
      const dayName = dayNames[new Date(year, month - 1, day).getDay()];
      axisLabel = `${month}/${day}(${dayName})`;
    }

    return {
      dateStr,
      month,
      day,
      axisLabel,
      isMonthStart,
      monthLabel: `${month}月`,
      starCount,
      emotionScore,
      emotionEmoji,
    };
  });

  const maxStars = Math.max(...dailyData.map((d) => d.starCount), 1);
  const totalStarsInRange = dailyData.reduce((sum, d) => sum + d.starCount, 0);
  const streakInfo = calculateStreak(quests);

  const rangeLabel = timeRange === '1week' ? '1週間' : timeRange === '1month' ? '1か月' : '3か月';

  // 表示期間の月の範囲テキスト（例: 「9月〜11月」）
  const firstMonth = dailyData[0]?.month;
  const lastMonth = dailyData[dailyData.length - 1]?.month;
  const monthRangeText = firstMonth === lastMonth ? `${firstMonth}月` : `${firstMonth}月〜${lastMonth}月`;

  // グラフの棒/点の幅を決定（1週間・1か月は1画面内に全表示、3か月はコンパクト幅＋横スクロール）
  const barWidth =
    timeRange === '1week'
      ? 'flex-1 min-w-0'
      : timeRange === '1month'
      ? 'flex-1 min-w-0'
      : 'w-2.5 flex-shrink-0';
  const barGap = timeRange === '1week' ? 'gap-2' : 'gap-[2px]';

  // SVG折れ線グラフ（1週間・1か月は1画面内に収まる viewBox 幅、3か月は横スクロール）
  const svgWidth =
    timeRange === '1week'
      ? 320
      : timeRange === '1month'
      ? 340
      : 40 + (dailyData.length - 1) * 8 + 20;
  const plotLeft = 34;
  const plotRight = svgWidth - 12;
  const stepX =
    dailyData.length > 1 ? (plotRight - plotLeft) / (dailyData.length - 1) : 0;
  const svgPoints = dailyData.map((d, index) => {
    const x = plotLeft + index * stepX;
    const y = 145 - d.emotionScore * 25;
    return { x, y, emoji: d.emotionEmoji, label: d.axisLabel, isMonthStart: d.isMonthStart, monthLabel: d.monthLabel };
  });
  const pathD = svgPoints.reduce((d, p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `${d} L ${p.x} ${p.y}`), '');

  // X軸ラベルと点の表示判定（長期間でも数字が重ならないようにする）
  const showDayLabel = (idx: number, isMonthStart: boolean) => {
    if (timeRange === '1week') return true;
    const minGap = timeRange === '1month' ? 3 : 4;
    if (isMonthStart || idx === dailyData.length - 1) return true;
    // 月初や最終日に近すぎる場合は重なり防止のためスキップ
    const nearBoundary = dailyData.some(
      (d, j) => (d.isMonthStart || j === dailyData.length - 1) && Math.abs(j - idx) < minGap
    );
    if (nearBoundary) return false;
    if (idx === 0) return true;
    return timeRange === '1month' ? idx % 5 === 0 : idx % 7 === 0;
  };
  const showDot = (idx: number) => timeRange !== '3months' || idx % 3 === 0 || idx === dailyData.length - 1;

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-background-light pb-12 select-none print:bg-white print:pb-0">
      <header className="bg-white border-b border-gray-100 px-6 pb-4 ios-safe-header flex items-center justify-between z-10 shadow-sm print:hidden">
        <div className="flex items-center gap-4">
          <button
            onClick={() => {
              if (window.history.length > 1) {
                router.back();
              } else {
                router.push('/route');
              }
            }}
            className="text-text-muted hover:text-text-main"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
          <h1 className="font-bold text-text-main text-lg">成長ダッシュボード 📈</h1>
        </div>
        <button
          onClick={() => window.print()}
          className="flex items-center gap-1.5 px-4 py-2 bg-quest-mission text-white text-xs font-bold rounded-xl shadow-sm hover:bg-blue-500 active:scale-95 transition-all"
        >
          <Printer className="w-4 h-4" />
          <span>印刷・PDF保存</span>
        </button>
      </header>

      <div className="p-4 space-y-5 print:p-0">

        {/* 期間切り替えピル */}
        <div className="flex bg-gray-100 p-1 rounded-2xl max-w-xs mx-auto print:hidden">
          {(['1week', '1month', '3months'] as const).map((r) => {
            const labels = { '1week': '1週間', '1month': '1か月', '3months': '3か月' };
            const isSelected = timeRange === r;
            return (
              <button
                key={r}
                type="button"
                onClick={() => setTimeRange(r)}
                className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
                  isSelected ? 'bg-white text-quest-mission shadow-xs' : 'text-text-muted hover:text-text-main'
                }`}
              >
                {labels[r]}
              </button>
            );
          })}
        </div>

        {/* ストリーク＆まとめカード */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-gradient-to-br from-orange-50 to-amber-50 rounded-2xl p-4 border border-orange-200/80 shadow-xs">
            <span className="text-[11px] font-bold text-orange-600 flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 fill-orange-500 text-orange-500" />
              連続達成ストリーク
            </span>
            <div className="text-2xl font-black text-orange-600 mt-1">
              {streakInfo.currentStreak}
              <span className="text-xs ml-0.5 font-bold">日連続</span>
            </div>
            <span className="text-[10px] text-orange-700/80 font-bold block mt-0.5">
              最高記録: {streakInfo.longestStreak}日
            </span>
          </div>

          <div className="bg-gradient-to-br from-yellow-50 to-amber-50 rounded-2xl p-4 border border-yellow-200/80 shadow-xs">
            <span className="text-[11px] font-bold text-yellow-700 flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-yellow-400 text-yellow-500" />
              {rangeLabel}の獲得星
            </span>
            <div className="text-2xl font-black text-yellow-600 mt-1">
              {totalStarsInRange}
              <span className="text-xs ml-0.5 font-bold">個</span>
            </div>
            <span className="text-[10px] text-yellow-700/80 font-bold block mt-0.5">
              今日: {dailyData[dailyData.length - 1]?.starCount ?? 0}個
            </span>
          </div>
        </div>

        {/* 1. 棒グラフ（日付別・星の数） */}
        <section className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-sm font-bold text-text-muted flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-quest-mission" />
              集めた星の数（日別・{rangeLabel}）
            </h2>
            <span className="text-xs font-extrabold text-quest-mission bg-blue-50 border border-blue-100 px-2.5 py-0.5 rounded-full">
              {monthRangeText}
            </span>
          </div>
          {timeRange === '3months' && (
            <p className="text-[10px] text-gray-400 font-semibold -mt-1">👉 横スクロールで全90日を確認できます</p>
          )}

          <div className="overflow-x-auto no-scrollbar pb-1">
            <div className={timeRange === '3months' ? 'min-w-max px-1' : 'w-full'}>
              {/* 棒エリア */}
              <div className={`h-36 flex items-end ${barGap} pt-4 border-b border-gray-100`}>
                {dailyData.map((data, idx) => {
                  const heightPercent = (data.starCount / maxStars) * 85;
                  return (
                    <div key={`bar-${idx}`} className={`flex flex-col items-center h-full justify-end ${barWidth}`}>
                      {timeRange === '1week' && (
                        <span className="text-[9px] font-black text-yellow-600 mb-0.5 leading-none">
                          {data.starCount > 0 ? `${data.starCount}★` : ''}
                        </span>
                      )}
                      <div
                        className="w-full rounded-t transition-all duration-500"
                        style={{
                          height: `${Math.max(heightPercent, data.starCount > 0 ? 4 : 0)}%`,
                          backgroundColor: data.starCount >= 5 ? '#FFCE54' : '#FFE8A3'
                        }}
                      />
                    </div>
                  );
                })}
              </div>

              {/* X軸ラベルエリア（棒の底辺を揃えるため分離） */}
              <div className={`flex ${barGap} pt-1 h-7`}>
                {dailyData.map((data, idx) => {
                  const visible = showDayLabel(idx, data.isMonthStart);
                  return (
                    <div key={`lbl-${idx}`} className={`flex flex-col items-center ${barWidth} overflow-visible`}>
                      {visible && (
                        <>
                          <span className={`font-bold text-text-muted whitespace-nowrap leading-tight ${timeRange === '1week' ? 'text-[10px]' : 'text-[9px]'}`}>
                            {data.axisLabel}
                          </span>
                          {data.isMonthStart && timeRange !== '1week' && (
                            <span className="text-[8px] font-black text-quest-mission whitespace-nowrap leading-none">
                              {data.monthLabel}
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex justify-between items-center text-xs text-text-muted font-bold">
            <span>{rangeLabel}の合計星獲得数:</span>
            <span className="text-sm text-yellow-600 font-black flex items-center gap-1">
              <Star className="w-4 h-4 fill-yellow-400 text-yellow-500" />
              {totalStarsInRange} 個
            </span>
          </div>
        </section>

        {/* 2. 折れ線グラフ（日別・気分） */}
        <section className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-sm font-bold text-text-muted flex items-center gap-1.5">
              <Smile className="w-4 h-4 text-quest-event" />
              心の状態の推移（日別・{rangeLabel}）
            </h2>
            <span className="text-xs font-extrabold text-amber-700 bg-amber-50 border border-amber-100 px-2.5 py-0.5 rounded-full">
              {monthRangeText}
            </span>
          </div>
          {timeRange === '3months' && (
            <p className="text-[10px] text-gray-400 font-semibold -mt-1">👉 横スクロールで全90日を確認できます</p>
          )}

          <div className="overflow-x-auto no-scrollbar pt-2">
            <div style={timeRange === '3months' ? { minWidth: `${svgWidth}px` } : undefined} className={timeRange !== '3months' ? 'w-full' : ''}>
              <svg viewBox={`0 0 ${svgWidth} 165`} className="w-full h-auto overflow-visible">
                {/* グリッド線 & 感情ラベル */}
                {[
                  { val: 5, label: '😆' },
                  { val: 4, label: '🙂' },
                  { val: 3, label: '😢' },
                  { val: 2, label: '🥱' },
                  { val: 1, label: '😡' }
                ].map((grid) => {
                  const y = 145 - grid.val * 25;
                  return (
                    <g key={grid.val} opacity="0.4">
                      <line x1="28" y1={y} x2={svgWidth - 5} y2={y} stroke="#E2E8F0" strokeWidth="1" strokeDasharray="3" />
                      <text x="4" y={y + 4} fontSize="11" fill="#718096">{grid.label}</text>
                    </g>
                  );
                })}

                {/* 月の区切り線 */}
                {svgPoints.filter((p) => p.isMonthStart && timeRange !== '1week').map((p, i) => (
                  <g key={`month-${i}`}>
                    <line x1={p.x} y1="0" x2={p.x} y2="132" stroke="#93C5FD" strokeWidth="1" strokeDasharray="4" opacity="0.6" />
                    <text x={p.x + 2} y="10" fontSize="9" fill="#3B82F6" fontWeight="bold">{p.monthLabel}</text>
                  </g>
                ))}

                {/* 折れ線 */}
                {pathD && (
                  <path
                    d={pathD}
                    fill="none"
                    stroke="#FFCE54"
                    strokeWidth={timeRange === '1week' ? 2.5 : 2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* プロット点 & ラベル */}
                {svgPoints.map((p, idx) => (
                  <g key={idx}>
                    {showDot(idx) && (
                      <>
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={timeRange === '1week' ? 4 : 2.5}
                          fill="#FFF"
                          stroke="#FFCE54"
                          strokeWidth={timeRange === '1week' ? 2 : 1.5}
                        />
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={timeRange === '1week' ? 1.5 : 1}
                          fill="#FFCE54"
                        />
                      </>
                    )}
                    {/* 絵文字（1週間・1か月で表示） */}
                    {timeRange !== '3months' && p.emoji && (
                      <text x={p.x} y={p.y - 8} textAnchor="middle" fontSize={timeRange === '1week' ? 12 : 9}>
                        {p.emoji}
                      </text>
                    )}
                    {/* X軸日付ラベル */}
                    {showDayLabel(idx, p.isMonthStart) && (
                      <text
                        x={p.x}
                        y="156"
                        textAnchor="middle"
                        fontSize={timeRange === '1week' ? 9 : 8}
                        fill="#718096"
                        fontWeight="bold"
                      >
                        {p.label}
                      </text>
                    )}
                  </g>
                ))}
              </svg>
            </div>
          </div>

          <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 text-[11px] font-semibold text-gray-700 leading-relaxed">
            💡 日記を書いた日の感情が折れ線に反映されます。青い縦線は月の変わり目です。
          </div>
        </section>

        {/* 3. 日記カレンダー */}
        <section className="space-y-3">
          <h2 className="text-base font-bold text-text-main flex items-center gap-1.5 px-1">
            <BookOpen className="w-5 h-5 text-quest-routine" />
            日記カレンダー 📅
          </h2>
          <DiaryCalendar diaries={diaries} isParentView={true} />
        </section>

      </div>
    </div>
  );
}
