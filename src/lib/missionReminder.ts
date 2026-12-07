/**
 * ミッション開始時刻の解析・フォーマット、およびアプリ内リマインド通知ユーティリティ
 */

/**
 * 時間帯文字列（例: "7時から8時まで", "16時30分から17時0分まで", "16:30〜"）から
 * 開始時刻の「0時からの経過分数」を返す。指定なし・パース不能な場合は null。
 */
export function parseQuestStartMinutes(timeStr?: string): number | null {
  if (!timeStr || timeStr === 'いつでも') return null;
  const match = timeStr.match(/(\d+)(?:時|:)?(\d+)?/);
  if (!match) return null;

  const hours = parseInt(match[1], 10);
  if (isNaN(hours) || hours < 0 || hours > 23) return null;

  const minutes = match[2]
    ? parseInt(match[2], 10)
    : timeStr.includes('30分')
    ? 30
    : 0;

  return hours * 60 + Math.min(59, Math.max(0, minutes));
}

/**
 * 時・分から保存用の時間帯文字列を組み立てる
 */
export function formatTimeRange(
  startHour: string,
  startMin: string,
  endHour: string,
  endMin: string
): string {
  const sMin = parseInt(startMin, 10) || 0;
  const eMin = parseInt(endMin, 10) || 0;
  const startLabel = sMin > 0 ? `${startHour}時${sMin}分` : `${startHour}時`;
  const endLabel = eMin > 0 ? `${endHour}時${eMin}分` : `${endHour}時`;
  return `${startLabel}から${endLabel}まで`;
}

/**
 * 保存済み時間帯文字列から [startHour, startMin, endHour, endMin] を復元する
 */
export function parseTimeRangeParts(timeStr: string): {
  startHour: string;
  startMin: string;
  endHour: string;
  endMin: string;
} | null {
  const match = timeStr.match(/(\d+)時(?:(\d+)分)?から(\d+)時(?:(\d+)分)?まで/);
  if (!match) return null;
  return {
    startHour: match[1],
    startMin: match[2] ? match[2].padStart(2, '0') : '00',
    endHour: match[3],
    endMin: match[4] ? match[4].padStart(2, '0') : '00',
  };
}

/**
 * Web Audio API を使ってやさしいチャイム音（2音）を鳴らす
 */
export function playGentleChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.18, now + startOffset + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration);
    };

    // C5 -> G5 の明るく優しいチャイム
    playTone(523.25, 0, 0.25);
    playTone(783.99, 0.16, 0.45);
  } catch {
    // ユーザー操作前の自動再生ブロックなどは無視
  }
}

/**
 * ブラウザ標準の通知 API（アプリ起動・許可済みの場合）でローカル通知を送る
 */
export function sendLocalBrowserNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    const notification = new Notification(title, {
      body,
      icon: '/icons/icon-192.png',
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  } catch {
    // 一部モバイルブラウザで new Notification() が制限される場合はアプリ内バナーのみで対応
  }
}
