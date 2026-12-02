/**
 * Bộ tiện ích tối thiểu cho template (thay cho "../../kit" của dự án gốc).
 * Nếu dự án đã có kit riêng với cùng tên hàm thì có thể đổi import về kit đó.
 */
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

export const useSeconds = (): number => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return frame / fps;
};

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const EASE = {
  out: Easing.bezier(0.16, 1, 0.3, 1),
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
  back: Easing.out(Easing.back(1.7)),
  linear: Easing.linear,
};
export type EaseKind = keyof typeof EASE;

/** 0 → 1 giữa giây `a` và `b`. */
export const ramp = (t: number, a: number, b: number, kind: EaseKind = "out"): number =>
  interpolate(t, [a, b], [0, 1], { ...clamp, easing: EASE[kind] });

export type CueLine = { id: string; text: string; start: number; end: number; words: { w: string; start: number; end: number }[] };
export type Cues = { total: number; voice: string; lines: CueLine[]; provisional?: boolean };

/** Bỏ dấu, chữ thường, chỉ giữ a-z0-9: dùng để khớp từ khoá với lời đọc. */
export const fold = (s: string): string =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/**
 * Giây bắt đầu của câu `id`, hoặc của từ đầu tiên trong câu chứa `word` (khớp không dấu).
 * CHÚ Ý: không thấy từ thì trả về đầu câu, không báo lỗi → luôn chạy scripts/check_cues.py để soát.
 */
export const cueAt = (cues: Cues, id: string, word?: string): number => {
  const line = cues.lines.find((l) => l.id === id);
  if (!line) {
    throw new Error(`Không có câu "${id}" trong cues`);
  }
  if (!word) {
    return line.start;
  }
  const key = fold(word);
  const hit = line.words.find((w) => fold(w.w).includes(key));
  return hit ? hit.start : line.start;
};

/** Chữ hiển thị trên phụ đề: bỏ thẻ SSML, sửa cách đọc phiên âm về chữ gốc nếu cần. */
export const displayText = (s: string): string => s.replace(/<[^>]+>/g, "");
