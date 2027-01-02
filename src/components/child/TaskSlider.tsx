'use client';

import React, { useState, useEffect } from 'react';
import { type SubTask } from '@/types';
import { ChevronLeft, ChevronRight, Check, Timer, Play, Pause, RotateCcw } from 'lucide-react';
import confetti from 'canvas-confetti';

interface TaskSliderProps {
  subTasks: SubTask[];
  onFinish: (completedSubTaskIds: string[]) => void;
}

export default function TaskSlider({ subTasks, onFinish }: TaskSliderProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [completedTasks, setCompletedTasks] = useState<Record<string, boolean>>({});

  // ADHD向け 取りかかり集中タイマー（分）
  const [selectedMinutes, setSelectedMinutes] = useState<number>(5);
  const [secondsLeft, setSecondsLeft] = useState<number>(5 * 60);
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(false);
  const [timerFinished, setTimerFinished] = useState<boolean>(false);

  useEffect(() => {
    if (!isTimerRunning || selectedMinutes === 0) return;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setIsTimerRunning(false);
          setTimerFinished(true);
          if (typeof window !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate([80, 50, 80]);
          }
          confetti({
            particleCount: 70,
            spread: 65,
            origin: { y: 0.3 },
            colors: ['#5D9CEC', '#48CFAD', '#FFCE54'],
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isTimerRunning, selectedMinutes]);

  const handleSelectPreset = (minutes: number) => {
    setSelectedMinutes(minutes);
    setSecondsLeft(minutes * 60);
    setTimerFinished(false);
    setIsTimerRunning(minutes > 0);
  };

  const formatClock = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const currentTask = subTasks[currentIndex];
  const isLast = currentIndex === subTasks.length - 1;

  const toggleComplete = (taskId: string) => {
    setCompletedTasks((prev) => {
      const next = { ...prev, [taskId]: !prev[taskId] };
      if (next[taskId]) {
        confetti({
          particleCount: 40,
          spread: 60,
          origin: { y: 0.8 },
          colors: ['#5D9CEC', '#48CFAD', '#FFCE54'],
        });
      }
      return next;
    });
  };

  const handleNext = () => {
    if (currentIndex < subTasks.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const handleSubmit = () => {
    const completedIds = subTasks.filter((t) => completedTasks[t.id]).map((t) => t.id);
    confetti({
      particleCount: 150,
      spread: 80,
      origin: { y: 0.6 },
    });
    onFinish(completedIds);
  };

  if (subTasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center text-gray-500">
        <p>予定内容が登録されていません。</p>
      </div>
    );
  }

  const progressPercent = ((currentIndex + 1) / subTasks.length) * 100;
  const totalSec = selectedMinutes * 60;
  const timerPercent = totalSec > 0 ? Math.round(((totalSec - secondsLeft) / totalSec) * 100) : 0;

  return (
    <div className="flex flex-col flex-1 bg-background-light p-4 justify-between select-none overflow-y-auto">
      <div className="space-y-3">
        {/* 集中タイマーバー */}
        <div className="bg-white rounded-2xl p-3.5 border border-blue-100 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-black text-quest-mission">
              <Timer className="w-4 h-4" />
              <span>集中タイマー</span>
            </div>
            <div className="flex items-center gap-1">
              {[5, 10, 15, 0].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleSelectPreset(m)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-black transition-all ${
                    selectedMinutes === m
                      ? 'bg-quest-mission text-white shadow-xs'
                      : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                  }`}
                >
                  {m === 0 ? 'なし' : `${m}分`}
                </button>
              ))}
            </div>
          </div>

          {selectedMinutes > 0 && (
            <>
              <div className="flex items-center justify-between gap-3">
                <div className="text-2xl font-black tracking-tight text-gray-800 tabular-nums">
                  {formatClock(secondsLeft)}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (secondsLeft === 0) {
                        setSecondsLeft(selectedMinutes * 60);
                        setTimerFinished(false);
                      }
                      setIsTimerRunning((prev) => !prev);
                    }}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-black text-white shadow-xs active:scale-95 transition-all ${
                      isTimerRunning ? 'bg-amber-500 hover:bg-amber-600' : 'bg-quest-routine hover:bg-emerald-500'
                    }`}
                  >
                    {isTimerRunning ? (
                      <>
                        <Pause className="w-3.5 h-3.5 fill-white" />
                        <span>ストップ</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-white" />
                        <span>スタート</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsTimerRunning(false);
                      setTimerFinished(false);
                      setSecondsLeft(selectedMinutes * 60);
                    }}
                    className="p-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 active:scale-95 transition-all"
                    title="リセット"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-gradient-to-r from-blue-400 to-quest-routine h-full transition-all duration-500"
                  style={{ width: `${timerPercent}%` }}
                />
              </div>
              {timerFinished && (
                <div className="text-[11px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5 text-center">
                  🎉 {selectedMinutes}分よく集中できたね！そのまま報告しよう！
                </div>
              )}
            </>
          )}
        </div>

        {/* 進捗バー */}
        <div>
          <div className="flex justify-between items-center text-xs text-text-muted font-bold mb-1.5">
            <span>ステップの進み具合</span>
            <span>{currentIndex + 1} / {subTasks.length}</span>
          </div>
          <div className="w-full bg-gray-200 h-2.5 rounded-full overflow-hidden">
            <div
              className="bg-quest-routine h-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* 中央：1タスク表示カード */}
      <div className="my-5 flex-1 flex flex-col justify-center">
        <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-md flex flex-col items-center justify-between min-h-[250px] text-center transform transition-all">
          <span className="text-xs font-black text-quest-mission bg-blue-50 border border-blue-100 px-3 py-1 rounded-full">
            ステップ {currentIndex + 1}
          </span>

          <h2 className="text-xl font-black text-text-main my-5 select-text leading-snug whitespace-pre-wrap">
            {currentTask.title}
          </h2>

          <button
            onClick={() => toggleComplete(currentTask.id)}
            className={`w-20 h-20 rounded-full border-4 flex items-center justify-center transition-all active:scale-95 ${
              completedTasks[currentTask.id]
                ? 'bg-quest-routine border-quest-routine text-white scale-110 shadow-lg'
                : 'bg-white border-gray-300 text-gray-300 hover:border-quest-routine'
            }`}
          >
            <Check className={`w-10 h-10 ${completedTasks[currentTask.id] ? 'stroke-[3px]' : ''}`} />
          </button>

          <span className="text-xs font-bold text-text-muted mt-3">
            {completedTasks[currentTask.id]
              ? 'クリア！もう一度押すと戻せます'
              : 'できたら上の丸ボタンをタップ！'}
          </span>
        </div>
      </div>

      {/* 下部：ナビゲーションボタン */}
      <div className="flex justify-between items-center gap-3 pb-2">
        <button
          onClick={handlePrev}
          disabled={currentIndex === 0}
          className="flex items-center justify-center w-12 h-12 rounded-full bg-white border border-gray-200 text-gray-600 shadow-sm active:scale-95 disabled:opacity-30 disabled:scale-100 shrink-0"
        >
          <ChevronLeft className="w-7 h-7" />
        </button>

        {isLast ? (
          <button
            onClick={handleSubmit}
            className="flex-1 bg-gradient-to-r from-yellow-400 to-amber-500 text-white font-black py-3.5 px-5 rounded-full text-base shadow-md active:scale-95 transition-transform hover:from-yellow-500 hover:to-amber-600 flex justify-center items-center gap-2"
          >
            できた！を親に報告する 🎉
          </button>
        ) : (
          <button
            onClick={handleNext}
            className="flex-1 bg-quest-mission text-white font-black py-3.5 px-5 rounded-full text-base shadow-md active:scale-95 transition-transform hover:bg-blue-500 flex justify-center items-center gap-2"
          >
            次へ進む
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
}
