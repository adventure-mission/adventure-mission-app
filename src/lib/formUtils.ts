import type React from 'react';

/**
 * スマホやPCで単一行入力(<input>)中に改行/Enterを押した際、
 * フォームが意図せず送信・保存されるのを防ぐ。
 */
export function preventEnterSubmit(e: React.KeyboardEvent<HTMLInputElement>) {
  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
    e.preventDefault();
  }
}

/**
 * ネイティブHTML5バリデーション(required等)を実行した上で保存処理を呼び出す。
 */
export function submitFormSafely(
  form: HTMLFormElement | null,
  onValidSubmit: () => void
) {
  if (form && !form.reportValidity()) {
    return;
  }
  onValidSubmit();
}
