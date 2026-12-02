"""Tải dữ liệu bản đồ thật cho dự án: đường giao thông chính (OpenStreetMap/Overpass) và lộ trình lái xe (OSRM).

Dùng (từ gốc dự án Remotion):
    python <skill>/scripts/fetch_osm.py public/videos/<slug>/project.json

Ra trong public/videos/<slug>/osm/:
    roads.json          đường motorway/trunk/primary/secondary trong bbox (cho hiệu ứng luồng xe)
    route-<poi>.json    lộ trình OSRM từ tâm khu đất tới từng POI trong "routes" (km thật hiện trên video)
Chỉ gửi toạ độ công khai tới overpass-api.de và router.project-osrm.org, không gửi thông tin cá nhân.
"""
import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

cfg_path = Path(sys.argv[1])
cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
out = cfg_path.parent / "osm"
out.mkdir(exist_ok=True)
UA = {"User-Agent": "remotion-bds-video/1.0"}


def get(url, data=None):
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, data=data, headers=UA)
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.read()
        except Exception as e:  # máy chủ công cộng hay quá tải: thử lại
            print("  thử lại:", e)
            time.sleep(5 + attempt * 5)
    raise SystemExit("Không tải được " + url)


lon0, lat0, lon1, lat1 = cfg["bbox"]
q = f'[out:json][timeout:120];way["highway"~"^(motorway|trunk|primary|secondary)$"]({lat0},{lon0},{lat1},{lon1});out geom qt;'
raw = get("https://overpass-api.de/api/interpreter", urllib.parse.urlencode({"data": q}).encode())
(out / "roads.json").write_bytes(raw)
print("roads:", len(json.loads(raw)["elements"]), "đoạn")

poly = cfg["site"]["polygon"]
sx = sum(p[0] for p in poly) / len(poly)
sy = sum(p[1] for p in poly) / len(poly)
for name in cfg.get("routes", []):
    px, py = cfg["poi"][name]["c"]
    url = f"https://router.project-osrm.org/route/v1/driving/{sx},{sy};{px},{py}?overview=full&geometries=geojson"
    raw = get(url)
    r = json.loads(raw)["routes"][0]
    (out / f"route-{name}.json").write_bytes(raw)
    print(f"route {name}: {r['distance'] / 1000:.1f} km, {r['duration'] / 60:.0f} phút")
    time.sleep(1.2)
