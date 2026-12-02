"""Đọc script.txt bằng edge-tts (giọng tiếng Việt), lấy mốc từng từ từ WordBoundary, ghép thành voice.wav + cues.json.

Dùng (từ gốc dự án):
    python scripts/edge_cues.py public/videos/<ten> [--voice vi-VN-NamMinhNeural] [--rate +0%] [--gap 0.55] [--lead 0.3] [--tail 2.4]

- script.txt: mỗi dòng `id | câu đọc`.
- Mỗi câu tạo riêng một file, cắt khoảng lặng đầu/cuối theo mốc từ, nối bằng khoảng lặng `gap` giây.
- cues.json theo định dạng kit: { total, voice, lines: [{id, text, start, end, words: [{w, start, end}]}] }.
- Cần ffmpeg (dùng `npx remotion ffmpeg`).
"""

import asyncio
import json
import subprocess
import sys
import wave
from pathlib import Path

import edge_tts

args = sys.argv[1:]
folder = Path(args[0])
opt = {k: v for k, v in zip(args[1::2], args[2::2])}
VOICE = opt.get("--voice", "vi-VN-NamMinhNeural")
RATE = opt.get("--rate", "+0%")
GAP = float(opt.get("--gap", "0.55"))
LEAD = float(opt.get("--lead", "0.3"))
TAIL = float(opt.get("--tail", "2.4"))
SR = 48000

tmp = folder / "tts"
tmp.mkdir(exist_ok=True)
lines = []
for raw in (folder / "script.txt").read_text(encoding="utf-8").splitlines():
    raw = raw.strip()
    if not raw or raw.startswith("#"):
        continue
    i, text = [x.strip() for x in raw.split("|", 1)]
    lines.append((i, text))


async def speak(i: str, text: str):
    # dịch vụ đôi khi trả rỗng ngẫu nhiên: thử lại có giãn cách
    for attempt in range(12):
        comm = edge_tts.Communicate(text, VOICE, rate=RATE, boundary="WordBoundary")
        audio = bytearray()
        words = []
        try:
            async for ch in comm.stream():
                if ch["type"] == "audio":
                    audio += ch["data"]
                elif ch["type"] == "WordBoundary":
                    s = ch["offset"] / 1e7
                    words.append({"w": ch["text"], "start": s, "end": s + ch["duration"] / 1e7})
            if audio and words:
                break
        except edge_tts.exceptions.NoAudioReceived:
            pass
        await asyncio.sleep(1.5 + attempt)
    else:
        raise SystemExit(f"edge-tts không trả âm thanh cho câu {i}")
    mp3 = tmp / f"{i}.mp3"
    mp3.write_bytes(bytes(audio))
    return words


def to_pcm(mp3: Path) -> bytes:
    wav = mp3.with_suffix(".wav")
    subprocess.run(
        f'npx remotion ffmpeg -y -v error -i "{mp3}" -ac 1 -ar {SR} -sample_fmt s16 "{wav}"',
        shell=True,
        check=True,
    )
    with wave.open(str(wav)) as w:
        return w.readframes(w.getnframes())


def silence(sec: float) -> bytes:
    return b"\x00\x00" * int(round(sec * SR))


async def main():
    out = bytearray(silence(LEAD))
    t = LEAD
    cue_lines = []
    for i, text in lines:
        words = await speak(i, text)
        pcm = to_pcm(tmp / f"{i}.mp3")
        a = max(0.0, words[0]["start"] - 0.05)
        b = min(len(pcm) / 2 / SR, words[-1]["end"] + 0.18)
        seg = pcm[int(a * SR) * 2 : int(b * SR) * 2]
        shift = t - a
        cue_lines.append(
            {
                "id": i,
                "text": text,
                "start": round(words[0]["start"] + shift, 3),
                "end": round(words[-1]["end"] + shift, 3),
                "words": [{"w": w["w"], "start": round(w["start"] + shift, 3), "end": round(w["end"] + shift, 3)} for w in words],
            }
        )
        out += seg
        t += len(seg) / 2 / SR
        out += silence(GAP)
        t += GAP
        print(f"{i:6s} {cue_lines[-1]['start']:6.2f}-{cue_lines[-1]['end']:6.2f}  {len(words)} từ  {text[:50]}")
    out += silence(TAIL)
    total = len(out) / 2 / SR
    with wave.open(str(folder / "voice.wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(bytes(out))
    rel = str((folder / "voice.wav").as_posix()).split("public/", 1)[1]
    json.dump({"total": round(total, 2), "voice": rel, "lines": cue_lines}, open(folder / "cues.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("total", round(total, 2), "->", folder / "voice.wav")


asyncio.run(main())
