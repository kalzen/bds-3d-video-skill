/**
 * Ghép giọng đọc + sound effect vào composition Remotion. Copy file này vào src/ của dự án.
 *
 * - buildTimeline(): mỗi cảnh = max(độ dài thiết kế, trễ giọng + độ dài giọng + đuôi + phần chồng
 *   sang cảnh sau). Cảnh chỉ giãn, không co — lời dài thì cảnh đứng lâu hơn, lời ngắn giữ nhịp.
 * - <VoiceLine>: đặt giọng của cảnh, trễ `delay` khung so với lúc cảnh mở.
 * - <Sfx>: đặt sound effect tại khung `at` TÍNH TỪ ĐẦU CẢNH chứa nó (Sequence lồng nhau tự cộng).
 *
 * Yêu cầu @remotion/media (Remotion ≥ 4.0.3xx). Bản Remotion cũ hơn: đổi import Audio sang
 * `import { Audio } from 'remotion'`.
 */
import { Audio } from '@remotion/media';
import React from 'react';
import { getInputProps, interpolate, Sequence, staticFile } from 'remotion';

export type VoiceEntry = { file: string; durationInSeconds: number };

export type VoiceManifest = { scenes: Record<string, VoiceEntry | undefined> };

export type SceneSpec = {
    id: string;
    /** Độ dài thiết kế (khung) — hiệu ứng của cảnh được dựng theo con số này. */
    duration: number;
    /** Số khung cảnh này mở ra chồng lên cuối cảnh trước (chuyển cảnh kiểu wipe/crossfade). */
    overlapPrev?: number;
    /** Giọng vào sau khi cảnh mở bao nhiêu khung (để hiệu ứng mở cảnh chạy trước). */
    voiceDelay?: number;
};

export type TimedScene<S extends SceneSpec> = S & { from: number; duration: number; voice?: VoiceEntry };

/** Khoảng lặng sau câu trước khi sang cảnh — câu không bị cắt ngay chữ cuối. */
export const VOICE_TAIL_FRAMES = 10;

export function buildTimeline<S extends SceneSpec>(scenes: S[], manifest: VoiceManifest, fps: number): TimedScene<S>[] {
    let cursor = 0;

    return scenes.map((scene, index) => {
        const voice = manifest.scenes[scene.id];
        const overlapPrev = scene.overlapPrev ?? 0;
        const overlapNext = scenes[index + 1]?.overlapPrev ?? 0;
        const needed = voice ? (scene.voiceDelay ?? 0) + Math.ceil(voice.durationInSeconds * fps) + VOICE_TAIL_FRAMES + overlapNext : 0;
        const from = cursor - overlapPrev;
        const duration = Math.max(scene.duration, needed);

        cursor = from + duration;

        return { ...scene, from, duration, voice };
    });
}

export function timelineDuration(timeline: { from: number; duration: number }[]): number {
    const last = timeline[timeline.length - 1];

    return last ? last.from + last.duration : 1;
}

export const VoiceLine: React.FC<{ voice?: VoiceEntry; delay?: number; volume?: number }> = ({ voice, delay = 0, volume = 1 }) =>
    voice ? (
        <Sequence from={delay} layout="none" name="Giọng đọc">
            <Audio src={staticFile(voice.file)} volume={volume} />
        </Sequence>
    ) : null;

/** Thư viện tải về bằng fetch-sfx.mjs giữ định dạng gốc: elements là MP3, còn lại WAV. */
const SFX_EXTENSION: Record<string, string> = { elements: 'mp3' };

/** "whoosh" → sfx/whoosh.wav · "elements/boom" → sfx/elements/boom.mp3 · "kenney/click_001" → .wav */
export function sfxPath(name: string): string {
    if (/\.(wav|mp3|ogg|m4a)$/.test(name)) {
        return `sfx/${name}`;
    }
    const folder = name.includes('/') ? name.split('/')[0] : '';

    return `sfx/${name}.${SFX_EXTENSION[folder] ?? 'wav'}`;
}

/**
 * Sound effect trong public/sfx/ — tên như "whoosh" (tự tổng hợp bằng make-sfx.mjs) hoặc
 * "elements/boom", "kenney/click_001" (tải bằng fetch-sfx.mjs, xem public/sfx/library.json). `volume` 0–1: các âm
 * đã được chuẩn hoá cùng độ to nên cùng một volume nghe ngang nhau. `fadeOut` (khung) để cắt êm
 * các âm dài (riser, rumble, ding) khi cảnh chuyển trước khi âm kết thúc.
 */
export const Sfx: React.FC<{ name: string; at: number; volume?: number; playbackRate?: number; fadeOut?: number; duration?: number }> = ({
    name,
    at,
    volume = 0.4,
    playbackRate = 1,
    fadeOut,
    duration,
}) => {
    /*
     * Render kiểm tra với --props='{"muteSfx":true}' để đo mốc giọng: SFX (riser, whoosh) lấp
     * khoảng lặng trước câu nên silencedetect sẽ nhận nhầm tiếng SFX là tiếng giọng.
     */
    if (getInputProps().muteSfx === true) {
        return null;
    }

    return (
        <Sequence from={at} durationInFrames={duration} layout="none" name={`SFX ${name}`}>
            <Audio
                src={staticFile(sfxPath(name))}
                playbackRate={playbackRate}
                volume={
                    fadeOut && duration
                        ? (frame) => volume * interpolate(frame, [duration - fadeOut, duration], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
                        : volume
                }
            />
        </Sequence>
    );
};
