"""Tạo dự án Google Earth Studio (.esp) chụp các ô ảnh vệ tinh NHÌN THẲNG XUỐNG theo project.json.

Dùng (từ gốc dự án Remotion):
    python <skill>/scripts/make_esp.py public/videos/<slug>/project.json

Ra: public/videos/<slug>/earth/project.esp  (+ earth/tiles.json lưu tâm/độ cao từng ô)

Mỗi ô = 1 keyframe (khung 0, 1, 2, ...). Trong Earth Studio:
  File → Import → chọn project.esp → Render → Advanced: kích thước tùy chỉnh VUÔNG (vd 4096×4096),
  định dạng JPEG, chọn thư mục lưu → Start. Chỉ lấy khung 0..n-1 (khung thừa phía sau bỏ đi).
Cạnh vùng phủ mặt đất của 1 ô (mét) = alt × 0.35256 (đã hiệu chỉnh với FOV của template, không phụ thuộc số px).
"""
import copy
import json
import sys
from pathlib import Path

cfg_path = Path(sys.argv[1])
cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
folder = cfg_path.parent
tiles = cfg["tiles"]
if len(tiles) > 10:
    raise SystemExit("Tối đa 10 ô mỗi file .esp (template dài 10 khung). Chia thành nhiều file.")

tmpl = Path(__file__).resolve().parent.parent / "assets" / "earth-template.esp"
d = json.loads(tmpl.read_text(encoding="utf-8"))
name = cfg.get("slug", "project")
d["settings"]["name"] = name
d["settings"]["duration"] = 10
d["scenes"][0]["duration"] = 10

rel = {
    "longitude": (0, lambda v: (v + 180) / 360),
    "latitude": (1, lambda v: (v + 90) / 180),
    "altitude": (2, lambda v: (v + 500) / (65117481 + 500)),
}


def walk(a):
    for x in a.get("attributes", []):
        if x["type"] in rel:
            idx, f = rel[x["type"]]
            mid = next((k for k in x["keyframes"] if "transitionIn" in k), None)
            kfs = []
            for i, t in enumerate(tiles):
                v = [t["c"][0], t["c"][1], t["alt"]][idx]
                k = {"time": round(i * 0.1, 4), "value": f(v)}
                if mid and 0 < i < len(tiles) - 1:
                    k["transitionIn"] = copy.deepcopy(mid["transitionIn"])
                    k["transitionOut"] = copy.deepcopy(mid["transitionOut"])
                kfs.append(k)
            x["keyframes"] = kfs
            x["value"]["relative"] = kfs[0]["value"]
        walk(x)


walk(d["scenes"][0])
(folder / "earth").mkdir(exist_ok=True)
(folder / "earth" / "project.esp").write_text(json.dumps(d), encoding="utf-8")
(folder / "earth" / "tiles.json").write_text(json.dumps(tiles, ensure_ascii=False, indent=1), encoding="utf-8")
for i, t in enumerate(tiles):
    print(f"khung {i}: {t['id']}  tâm {t['c']}  cao {t['alt']} m  → phủ {t['alt'] * 0.35256:,.0f} m  ({t.get('_vai', '')})")
print("->", folder / "earth" / "project.esp")
