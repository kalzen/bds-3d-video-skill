"""Soát mọi chỗ code gọi A("câu", "từ") có thật trong cues.json không (cueAt không thấy từ sẽ lặng lẽ trả về đầu câu → chữ/ảnh hiện sai lúc).

Dùng: python <skill>/scripts/check_cues.py src/videos/<slug> public/videos/<slug>/cues.json
"""
import json
import re
import sys
import unicodedata
from pathlib import Path


def fold(s):
    s = unicodedata.normalize("NFD", s.lower()).replace("đ", "d")
    return re.sub(r"[^a-z0-9]", "", "".join(c for c in s if unicodedata.category(c) != "Mn"))


src, cues_path = Path(sys.argv[1]), Path(sys.argv[2])
cues = json.loads(cues_path.read_text(encoding="utf-8"))
lines = {l["id"]: l for l in cues["lines"]}
bad = 0
seen = set()
for f in sorted(src.glob("*.ts*")):
    for m in re.finditer(r'\bA\(\s*"([^"]+)"\s*(?:,\s*"([^"]+)")?\s*\)', f.read_text(encoding="utf-8")):
        i, w = m.group(1), m.group(2)
        if (i, w) in seen:
            continue
        seen.add((i, w))
        if i not in lines:
            print(f"THIẾU CÂU  {f.name}: A(\"{i}\")")
            bad += 1
            continue
        if w:
            hit = [x for x in lines[i]["words"] if fold(w) in fold(x["w"])]
            if not hit:
                print(f"THIẾU TỪ   {f.name}: A(\"{i}\", \"{w}\") — câu: {lines[i]['text']}")
                bad += 1
            else:
                first = hit[0]["w"]
                if fold(first) != fold(w):
                    print(f"khớp gần   A(\"{i}\", \"{w}\") → \"{first}\" {hit[0]['start']:.2f}s (xem có đúng từ định bắt không)")
print(f"{len(seen)} mốc, {bad} lỗi")
sys.exit(1 if bad else 0)
