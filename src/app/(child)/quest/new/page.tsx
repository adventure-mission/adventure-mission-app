'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAppStore } from '@/store/useAppStore';
import { getTodayLocalDateStr, parseLocalDateStr } from '@/lib/dateUtils';
import { formatTimeRange, parseTimeRangeParts } from '@/lib/missionReminder';
import { preventEnterSubmit, submitFormSafely } from '@/lib/formUtils';
import { ArrowLeft, Save, Calendar, Clock, MapPin as MapPinIcon, Users, FileText, CheckSquare, Target, Settings, Sparkles, Plus, Bell } from 'lucide-react';
import confetti from 'canvas-confetti';
import ChildBottomNav from '@/components/child/ChildBottomNav';

function QuestForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get('edit');
  const fromParam = searchParams.get('from');
  const backUrl = fromParam === 'dashboard' ? '/dashboard' : '/route';
  const { addQuest, quests, updateQuest } = useAppStore();

  // マウントチェック (Next.js Hydrationエラー対策)
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  // フォームステート
  const [date, setDate] = useState('');
  
  // 時間帯ステート（何時何分から何時何分まで ＋ 開始前リマインド）
  const [isTimeRangeActive, setIsTimeRangeActive] = useState(false);
  const [startTime, setStartTime] = useState('9');
  const [startMin, setStartMin] = useState('00');
  const [endTime, setEndTime] = useState('17');
  const [endMin, setEndMin] = useState('00');
  const [notifyBeforeMinutes, setNotifyBeforeMinutes] = useState<0 | 5 | 10>(5);
  
  // どこで（場所）ステート
  const [selectedLocation, setSelectedLocation] = useState('自宅');
  const [customLocation, setCustomLocation] = useState('');
  
  // だれと（一緒の人）ステート
  const [selectedPerson, setSelectedPerson] = useState('一人で');
  const [customPerson, setCustomPerson] = useState('');
  
  const [title, setTitle] = useState('');
  const [goal, setGoal] = useState('');
  const [promise, setPromise] = useState('');
  const [reward, setReward] = useState('');
  const [difficulty, setDifficulty] = useState(2);
  
  // 繰り返し設定
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceDays, setRecurrenceDays] = useState<number[]>([]);
  const [isSpecial, setIsSpecial] = useState(false);


  // 初期日付を今日にセット
  useEffect(() => {
    const today = getTodayLocalDateStr();
    setDate(today);
  }, []);

  // 編集モード時の初期データロード
  useEffect(() => {
    if (editId) {
      let target = quests.find((q) => q.id === editId);
      if (target) {
        // もしインスタンス（子予定）だった場合、大元のマスター予定の繰り返し設定などを読み込む
        if (target.parentRecurringId) {
          const master = quests.find((q) => q.id === target?.parentRecurringId);
          if (master) {
            target = master;
          }
        }

        setTitle(target.title);
        setDate(target.date);
        setIsSpecial(Boolean(target.isEventJudgmentDay));
        setDifficulty(target.difficulty);
        setGoal(target.goal || '');
        setPromise(target.promise || '');
        setReward(target.reward || '');
        setIsRecurring(!!target.isRecurring);
        setRecurrenceDays(target.recurrenceDays || []);

        // 時間帯・リマインドの逆変換
        if (target.time) {
          setIsTimeRangeActive(true);
          const parsed = parseTimeRangeParts(target.time);
          if (parsed) {
            setStartTime(parsed.startHour);
            setStartMin(parsed.startMin);
            setEndTime(parsed.endHour);
            setEndMin(parsed.endMin);
          }
          setNotifyBeforeMinutes(target.notifyBeforeMinutes ?? 5);
        } else {
          setIsTimeRangeActive(false);
          setNotifyBeforeMinutes(target.notifyBeforeMinutes ?? 5);
        }

        // 場所の逆変換
        const presetLocations = ['自宅', '学校', '公園', '教室', '習い事'];
        if (target.location) {
          if (presetLocations.includes(target.location) || ['おうち', 'こうえん', 'きょうしつ', 'ならいごと'].includes(target.location)) {
            const locMap: Record<string, string> = {
              'おうち': '自宅',
              'こうえん': '公園',
              'きょうしつ': '教室',
              'ならいごと': '習い事',
            };
            setSelectedLocation(locMap[target.location] || target.location);
            setCustomLocation('');
          } else {
            setSelectedLocation('その他');
            setCustomLocation(target.location);
          }
        }

        // 一緒の人の逆変換
        const presetPeople = ['一人で', 'お母さん', 'お父さん', 'お友達', '先生'];
        if (target.people) {
          if (presetPeople.includes(target.people) || ['ひとりで', 'おかあさん', 'おとうさん', 'おともだち', 'せんせい'].includes(target.people)) {
            const peopleMap: Record<string, string> = {
              'ひとりで': '一人で',
              'おかあさん': 'お母さん',
              'おとうさん': 'お父さん',
              'おともだち': 'お友達',
              'せんせい': '先生',
            };
            setSelectedPerson(peopleMap[target.people] || target.people);
            setCustomPerson('');
          } else {
            setSelectedPerson('その他');
            setCustomPerson(target.people);
          }
        }
      }
    }
  }, [editId, quests]);


  const formRef = useRef<HTMLFormElement>(null);

  const saveQuest = () => {
    if (!date) {
      alert('日付を入力してください');
      return;
    }
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      alert('「何をする」を入力してください');
      return;
    }

    // 時間帯、場所、だれとの設定値を取得
    const timeValue = isTimeRangeActive ? formatTimeRange(startTime, startMin, endTime, endMin) : undefined;
    const notifyValue = isTimeRangeActive ? notifyBeforeMinutes : undefined;
    const locationValue = selectedLocation === 'その他' ? customLocation.trim() : selectedLocation;
    const peopleValue = selectedPerson === 'その他' ? customPerson.trim() : selectedPerson;

    if (selectedLocation === 'その他' && !customLocation.trim()) {
      alert('「場所」を入力してください');
      return;
    }

    if (selectedPerson === 'その他' && !customPerson.trim()) {
      alert('「一緒の人」を入力してください');
      return;
    }

    if (isRecurring && recurrenceDays.length === 0) {
      alert('繰り返しにする曜日を選択してください');
      return;
    }

    if (editId) {
      const target = quests.find((q) => q.id === editId);
      const updateTargetId = target?.parentRecurringId || editId;

      updateQuest(updateTargetId, {
        title: trimmedTitle,
        type: isSpecial ? 'event' : (isRecurring ? 'routine' : 'mission'),
        date,
        time: timeValue,
        location: locationValue || undefined,
        people: peopleValue || undefined,
        goal: goal.trim() || undefined,
        promise: promise.trim() || undefined,
        reward: reward.trim() || undefined,
        difficulty,
        isRecurring,
        recurrenceDays,
        isEventJudgmentDay: isSpecial,
        bonusStars: isSpecial ? 5 : undefined,
        notifyBeforeMinutes: notifyValue,
      });

      alert('予定を変更しました！✨');
    } else {
      addQuest({
        title: trimmedTitle,
        type: isSpecial ? 'event' : (isRecurring ? 'routine' : 'mission'),
        date,
        time: timeValue,
        location: locationValue || undefined,
        people: peopleValue || undefined,
        goal: goal.trim() || undefined,
        promise: promise.trim() || undefined,
        reward: reward.trim() || undefined,
        difficulty,
        isRecurring,
        recurrenceDays,
        isEventJudgmentDay: isSpecial,
        bonusStars: isSpecial ? 5 : undefined,
        notifyBeforeMinutes: notifyValue,
      });


      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 }
      });

      alert('予定を追加しました！地図を確認してみてください 🗺️✨');
    }

    router.push(backUrl);
  };

  const handleSaveClick = () => {
    submitFormSafely(formRef.current, saveQuest);
  };

  if (!mounted) return null;

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-background-light pb-24 select-none">
      <header className="bg-white border-b border-gray-100 px-6 pb-4 ios-safe-header flex items-center gap-4 z-10 shadow-sm">
        <button type="button" onClick={() => router.push(backUrl)} className="text-text-muted hover:text-text-main">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="font-bold text-text-main text-lg">
          {editId ? '予定を変更する ✏️' : '予定を追加する 📝'}
        </h1>
      </header>

      <form ref={formRef} onSubmit={(e) => e.preventDefault()} className="p-4 space-y-5">
        


        {/* 1. 基本設定 */}
        <section className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm space-y-4">
          {/* 日付 (必須) */}
          <div>
            <label className="text-xs font-bold text-text-muted flex items-center gap-1.5 mb-2">
              <Calendar className="w-4 h-4 text-quest-mission" />
              日付 <span className="text-red-500 font-extrabold text-sm">※</span>
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              onKeyDown={preventEnterSubmit}
              className="w-full max-w-full px-3 py-3 rounded-xl border border-gray-200 focus:outline-none text-sm font-bold text-text-main bg-white box-border"
              required
            />
          </div>

          {/* 繰り返し設定 */}
          <div className="pt-2 border-t border-gray-50">
            <button
              type="button"
              onClick={() => {
                const nextState = !isRecurring;
                setIsRecurring(nextState);
                if (nextState) {
                  const currentDay = date ? parseLocalDateStr(date).getDay() : new Date().getDay();
                  setRecurrenceDays([currentDay]);
                } else {
                  setRecurrenceDays([]);
                }
              }}
              className={`flex items-center justify-between w-full px-4 py-3 rounded-xl border transition-all ${
                isRecurring
                  ? 'bg-blue-50 border-blue-200 text-quest-mission shadow-sm'
                  : 'bg-gray-50 border-gray-100 text-text-muted'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold">🔁 毎週繰り返す</span>
              </div>
              <div className={`w-10 h-6 rounded-full transition-colors relative ${isRecurring ? 'bg-quest-mission' : 'bg-gray-300'}`}>
                <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${isRecurring ? 'right-1' : 'left-1'}`} />
              </div>
            </button>

            {isRecurring && (
              <div className="mt-3 bg-gray-50 border border-gray-100 p-4 rounded-2xl animate-fade-in space-y-2">
                <label className="text-[11px] font-bold text-text-muted block">繰り返す曜日（選択）</label>
                <div className="grid grid-cols-7 gap-1">
                  {[
                    { val: 1, label: '月' },
                    { val: 2, label: '火' },
                    { val: 3, label: '水' },
                    { val: 4, label: '木' },
                    { val: 5, label: '金' },
                    { val: 6, label: '土' },
                    { val: 0, label: '日' }
                  ].map((d) => {
                    const isSelected = recurrenceDays.includes(d.val);
                    return (
                      <button
                        key={d.val}
                        type="button"
                        onClick={() => {
                          if (isSelected) {
                            setRecurrenceDays(recurrenceDays.filter((x) => x !== d.val));
                          } else {
                            setRecurrenceDays([...recurrenceDays, d.val]);
                          }
                        }}
                        className={`py-2 rounded-lg text-xs font-bold text-center border transition-all ${
                          isSelected
                            ? 'bg-quest-mission text-white border-transparent shadow-sm'
                            : 'bg-white text-text-muted border-gray-200 hover:bg-gray-100'
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 何をする (必須) */}
          <div>
            <label className="text-xs font-bold text-text-muted flex items-center gap-1.5 mb-2">
              <Target className="w-4 h-4 text-quest-event" />
              何をする（予定内容） <span className="text-red-500 font-extrabold text-sm">※</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={preventEnterSubmit}
              enterKeyHint="done"
              placeholder="例: 公文の宿題、体操クラブ"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none text-sm font-semibold text-text-main select-text"
              required
            />
          </div>
        </section>

        {/* 2. 任意項目（日時と場所） */}
        <section className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm space-y-4">
          {/* 時間帯 */}
          <div>
            <label className="text-xs font-bold text-text-muted flex items-center gap-1.5 mb-2">
              <Clock className="w-4 h-4 text-gray-400" />
              時間帯
            </label>
            <div className="space-y-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsTimeRangeActive(false)}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all border ${
                    !isTimeRangeActive
                      ? 'bg-quest-mission text-white border-transparent shadow-sm'
                      : 'bg-gray-50 text-text-muted border-gray-100 hover:bg-gray-100'
                  }`}
                >
                  ✨ 指定なし
                </button>
                <button
                  type="button"
                  onClick={() => setIsTimeRangeActive(true)}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all border ${
                    isTimeRangeActive
                      ? 'bg-quest-mission text-white border-transparent shadow-sm'
                      : 'bg-gray-50 text-text-muted border-gray-100 hover:bg-gray-100'
                  }`}
                >
                  ⏰ 時間を指定
                </button>
              </div>

              {isTimeRangeActive && (
                <div className="space-y-3 bg-gray-50 border border-gray-100 p-3.5 rounded-2xl animate-fade-in">
                  <div className="flex items-center justify-center flex-wrap gap-2">
                    <div className="flex items-center gap-1 whitespace-nowrap">
                      <select
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        className="px-2 py-2 rounded-lg border border-gray-200 focus:outline-none text-sm font-bold text-text-main bg-white"
                      >
                        {Array.from({ length: 24 }, (_, i) => i.toString()).map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                      <span className="text-xs font-bold text-text-muted">時</span>
                      <select
                        value={startMin}
                        onChange={(e) => setStartMin(e.target.value)}
                        className="px-2 py-2 rounded-lg border border-gray-200 focus:outline-none text-sm font-bold text-text-main bg-white"
                      >
                        {Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0')).map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                      <span className="text-xs font-bold text-text-muted">分から</span>
                    </div>

                    <div className="flex items-center gap-1 whitespace-nowrap">
                      <select
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                        className="px-2 py-2 rounded-lg border border-gray-200 focus:outline-none text-sm font-bold text-text-main bg-white"
                      >
                        {Array.from({ length: 24 }, (_, i) => i.toString()).map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                      <span className="text-xs font-bold text-text-muted">時</span>
                      <select
                        value={endMin}
                        onChange={(e) => setEndMin(e.target.value)}
                        className="px-2 py-2 rounded-lg border border-gray-200 focus:outline-none text-sm font-bold text-text-main bg-white"
                      >
                        {Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0')).map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                      <span className="text-xs font-bold text-text-muted">分まで</span>
                    </div>
                  </div>

                  {/* 開始前のお知らせ選択 */}
                  <div className="pt-2.5 border-t border-gray-200/70 space-y-1.5">
                    <label className="text-[11px] font-bold text-text-muted flex items-center gap-1">
                      <Bell className="w-3.5 h-3.5 text-amber-500" />
                      <span>開始前のお知らせ（アプリを開いている間）</span>
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([
                        { val: 5, label: '🔔 5分前' },
                        { val: 10, label: '🔔 10分前' },
                        { val: 0, label: 'お知らせなし' },
                      ] as const).map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          onClick={() => setNotifyBeforeMinutes(opt.val)}
                          className={`py-2 px-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                            notifyBeforeMinutes === opt.val
                              ? 'bg-amber-500 text-white border-transparent shadow-xs'
                              : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* どこで */}
          <div>
            <label className="text-xs font-bold text-text-muted flex items-center gap-1.5 mb-2">
              <MapPinIcon className="w-4 h-4 text-gray-400" />
              場所
            </label>
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                {[
                  { value: '自宅', label: '🏠 自宅' },
                  { value: '学校', label: '🏫 学校' },
                  { value: '公園', label: '🛝 公園' },
                  { value: '習い事', label: '✏️ 習い事' },
                  { value: '教室', label: '🚪 教室' },
                  { value: 'その他', label: '📍 その他' }
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setSelectedLocation(opt.value);
                      if (opt.value !== 'その他') {
                        setCustomLocation('');
                      }
                    }}
                    className={`py-2.5 px-2 rounded-xl text-xs font-bold text-center transition-all border ${
                      selectedLocation === opt.value
                        ? 'bg-quest-mission text-white border-transparent shadow-sm scale-[1.02]'
                        : 'bg-gray-50 text-text-muted border-gray-100 hover:bg-gray-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {selectedLocation === 'その他' && (
                <input
                  type="text"
                  value={customLocation}
                  onChange={(e) => setCustomLocation(e.target.value)}
                  onKeyDown={preventEnterSubmit}
                  enterKeyHint="done"
                  placeholder="実施場所を入力してください"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none text-sm font-semibold text-text-main select-text animate-fade-in"
                  required
                />
              )}
            </div>
          </div>

          {/* だれと */}
          <div>
            <label className="text-xs font-bold text-text-muted flex items-center gap-1.5 mb-2">
              <Users className="w-4 h-4 text-gray-400" />
              参加者（誰と）
            </label>
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                {[
                  { value: '一人で', label: '👤 一人で' },
                  { value: 'お母さん', label: '👩 お母さん' },
                  { value: 'お父さん', label: '👨 お父さん' },
                  { value: 'お友達', label: '👦 お友達' },
                  { value: '先生', label: '🏫 先生' },
                  { value: 'その他', label: '✏️ その他' }
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setSelectedPerson(opt.value);
                      if (opt.value !== 'その他') {
                        setCustomPerson('');
                      }
                    }}
                    className={`py-2.5 px-2 rounded-xl text-xs font-bold text-center transition-all border ${
                      selectedPerson === opt.value
                        ? 'bg-quest-routine text-white border-transparent shadow-sm scale-[1.02]'
                        : 'bg-gray-50 text-text-muted border-gray-100 hover:bg-gray-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {selectedPerson === 'その他' && (
                <input
                  type="text"
                  value={customPerson}
                  onChange={(e) => setCustomPerson(e.target.value)}
                  onKeyDown={preventEnterSubmit}
                  enterKeyHint="done"
                  placeholder="一緒に行う人を入力してください"
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none text-sm font-semibold text-text-main select-text animate-fade-in"
                  required
                />
              )}
            </div>
          </div>
        </section>

        {/* 3. 任意項目（目標と約束・ごほうび） */}
        <section className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm space-y-4">
          {/* 目標 */}
          <div>
            <label className="text-xs font-bold text-text-muted flex items-center gap-1.5 mb-2">
              <FileText className="w-4 h-4 text-quest-mission" />
              目標
            </label>
            <textarea
              rows={2}
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="例: プリントを3枚頑張る"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none text-sm font-semibold text-text-main select-text resize-y leading-relaxed"
            />
          </div>

          {/* 約束 */}
          <div>
            <label className="text-xs font-bold text-text-muted flex items-center gap-1.5 mb-2">
              <CheckSquare className="w-4 h-4 text-quest-routine" />
              約束（ルール・任意）
            </label>
            <textarea
              rows={2}
              value={promise}
              onChange={(e) => setPromise(e.target.value)}
              placeholder="例: 終わったら文房具を片付ける"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none text-sm font-semibold text-text-main select-text resize-y leading-relaxed"
            />
          </div>

          {/* ごほうび */}
          <div>
            <label className="text-xs font-bold text-text-muted flex items-center gap-1.5 mb-2">
              <Sparkles className="w-4 h-4 text-quest-event" />
              ご褒美（目標達成時のご褒美 - 任意）
            </label>
            <textarea
              rows={2}
              value={reward}
              onChange={(e) => setReward(e.target.value)}
              placeholder="例: お菓子を食べる、新しいおもちゃ"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none text-sm font-semibold text-text-main select-text resize-y leading-relaxed"
            />
          </div>
        </section>

        {/* 4. 特別な予定設定（ボーナス星） */}
        <section className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <label className="text-sm font-bold text-text-main flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-yellow-500 fill-yellow-400" />
                特別な予定にする
              </label>
              <p className="text-xs text-text-muted">
                運動会やテスト、お出かけなど。達成時にボーナス星（+5⭐）がもらえます！
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsSpecial(!isSpecial)}
              className={`w-12 h-7 rounded-full transition-colors relative flex-shrink-0 ${
                isSpecial ? 'bg-yellow-400' : 'bg-gray-200'
              }`}
            >
              <div
                className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                  isSpecial ? 'right-1' : 'left-1'
                }`}
              />
            </button>
          </div>
        </section>



        {/* 登録ボタン */}
        <button
          type="button"
          onClick={handleSaveClick}
          className="w-full bg-quest-routine text-white font-bold py-4 rounded-full text-lg shadow-md active:scale-95 transition-transform hover:bg-green-500 flex justify-center items-center gap-2"
        >
          <Save className="w-6 h-6" />
          <span>{editId ? '変更を保存する！' : '予定を追加する！'}</span>
        </button>

      </form>
      {fromParam !== 'dashboard' && <ChildBottomNav />}
    </div>
  );
}

export default function NewQuestChildPage() {
  return (
    <Suspense fallback={
      <div className="flex-1 flex justify-center items-center h-screen bg-background-light">
        <span className="text-sm font-bold text-text-muted">読み込み中...</span>
      </div>
    }>
      <QuestForm />
    </Suspense>
  );
}
