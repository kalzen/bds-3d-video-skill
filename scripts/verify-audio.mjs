#!/usr/bin/env node
/**
 * Kiểm tra video đã render — chạy từ gốc dự án Remotion:
 *
 *   node scripts/verify-audio.mjs out/video.mp4
 *   node scripts/verify-audio.mjs out/video.mp4 --expect=0,3.8,6.4   so mốc giọng vào với dự tính (giây)
 *
 * Báo: codec, pix_fmt (cảnh báo yuvj420p), có tiếng hay không, độ dài, độ to tích hợp (LUFS) và
 * đỉnh thật (dBTP) qua loudnorm, các mốc tiếng bắt đầu lại sau khoảng lặng (silencedetect).
 * Dùng ffmpeg kèm Remotion — bản này bị lược (không có muxer `null`, không có volumedetect),
 * nên các phép đo ghi tạm ra WAV trong thư mục tạm rồi xoá.
 */
import { execSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const file = process.argv[2] ? resolve(process.cwd(), process.argv[2]) : '';
const expectArg = process.argv.find((arg) => arg.startsWith('--expect='));
const expected = expectArg ? expectArg.slice('--expect='.length).split(',').map(Number) : [];

if (!file || !existsSync(file)) {
    console.error('Cách dùng: node scripts/verify-audio.mjs <video.mp4> [--expect=0,3.8,...]');
    process.exitCode = 1;
} else {
    run();
}

function tool(command) {
    return execSync(`npx remotion ${command}`, { cwd: process.cwd(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function run() {
    const problems = [];
    const probe = JSON.parse(tool(`ffprobe -v error -show_streams -show_format -of json "${file}"`));
    const video = probe.streams.find((stream) => stream.codec_type === 'video');
    const audio = probe.streams.find((stream) => stream.codec_type === 'audio');
    const duration = Number(probe.format.duration);

    console.log(`\n${file}`);
    console.log(`  Độ dài     ${duration.toFixed(3)}s`);
    if (video) {
        console.log(`  Hình       ${video.codec_name} ${video.width}x${video.height} ${video.r_frame_rate}fps, ${video.nb_frames ?? '?'} khung, ${video.pix_fmt} ${video.color_space ?? ''}`);
        if (video.pix_fmt === 'yuvj420p') {
            problems.push('pix_fmt yuvj420p (dải màu full/JPEG) — dễ bạc màu trên Instagram/iPhone. Render với --pixel-format=yuv420p --image-format=png --color-space=bt709.');
        }
    }

    if (!audio) {
        problems.push('Không có luồng âm thanh — Audio chưa được gắn hoặc manifest giọng đang trống.');
        report(problems);

        return;
    }

    console.log(`  Tiếng      ${audio.codec_name} ${audio.sample_rate}Hz ${audio.channels}ch`);

    const scratch = join(tmpdir(), `verify-audio-${process.pid}.wav`);
    try {
        const loud = tool(`ffmpeg -hide_banner -y -i "${file}" -vn -af loudnorm=print_format=json -c:a pcm_s16le "${scratch}" 2>&1`);
        const json = loud.slice(loud.lastIndexOf('{'), loud.lastIndexOf('}') + 1);
        const stats = JSON.parse(json);
        const lufs = Number(stats.input_i);
        const truePeak = Number(stats.input_tp);
        console.log(`  Độ to      ${lufs.toFixed(1)} LUFS, đỉnh ${truePeak.toFixed(1)} dBTP`);
        if (truePeak > -1) {
            problems.push(`Đỉnh ${truePeak.toFixed(1)} dBTP > -1 — có thể vỡ tiếng khi nền tảng nén lại. Giảm volume SFX/giọng.`);
        }
        if (lufs < -20) {
            problems.push(`Độ to ${lufs.toFixed(1)} LUFS hơi nhỏ (mạng xã hội chuẩn hoá về ~-14). Tăng volume giọng.`);
        }

        const silence = tool(`ffmpeg -hide_banner -y -i "${file}" -vn -af silencedetect=noise=-45dB:d=0.3 -c:a pcm_s16le "${scratch}" 2>&1`);
        const starts = [...silence.matchAll(/silence_start: ([\d.]+)/g)].map((match) => Number(match[1]));
        const ends = [...silence.matchAll(/silence_end: ([\d.]+)/g)].map((match) => Number(match[1]));
        const onsets = [...(starts[0] !== undefined && starts[0] < 0.01 ? [] : [0]), ...ends.filter((end) => end < duration - 0.05)];

        console.log(`  Tiếng vào  ${onsets.map((value) => value.toFixed(2)).join('  ')} (giây, sau mỗi khoảng lặng ≥0,3s)`);

        for (const target of expected) {
            const nearest = onsets.reduce((best, value) => (Math.abs(value - target) < Math.abs(best - target) ? value : best), Number.POSITIVE_INFINITY);
            const drift = Math.abs(nearest - target);
            console.log(`    dự tính ${target.toFixed(2)}s → gần nhất ${Number.isFinite(nearest) ? nearest.toFixed(2) : '—'}s ${drift <= 0.1 ? '✓' : '✗'}`);
            if (drift > 0.1) {
                problems.push(`Không thấy tiếng vào quanh ${target}s (lệch ${Number.isFinite(drift) ? drift.toFixed(2) : '∞'}s).`);
            }
        }
    } finally {
        rmSync(scratch, { force: true });
    }

    report(problems);
}

function report(problems) {
    if (problems.length === 0) {
        console.log('\n✓ Không phát hiện vấn đề.\n');

        return;
    }

    console.log('\nVấn đề:');
    for (const problem of problems) {
        console.log(`  ✗ ${problem}`);
    }
    console.log('');
    process.exitCode = 1;
}
