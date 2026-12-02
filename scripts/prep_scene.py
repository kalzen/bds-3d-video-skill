"""Dựng scene.json cho template 3D từ project.json + ảnh Earth Studio + dữ liệu OSM/OSRM.

Dùng (từ gốc dự án Remotion, sau make_esp.py → render Earth Studio → fetch_osm.py):
    python <skill>/scripts/prep_scene.py public/videos/<slug>/project.json

Toạ độ thế giới: mét, gốc O = project.origin; x = đông, z = nam, y = độ cao.
Ra:
    public/videos/<slug>/scene.json   tiles, roads, routes, poi, coast, towers, site
    out/<slug>-layout.jpg             ảnh kiểm tra: ranh + đường nội khu + tòa vẽ lên ảnh vệ tinh cận nhất
Kiểm tra bắt buộc: diện tích ranh tính ra lệch < 5% so với areaHaOfficial; số tòa đúng; tòa không chồng nhau, không ra khỏi ranh.
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from shapely.geometry import LineString, Point, Polygon

cfg_path = Path(sys.argv[1])
cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
folder = cfg_path.parent
slug = cfg.get("slug", folder.name)
LON0, LAT0 = cfg["origin"]
MX = 111320 * math.cos(math.radians(LAT0))
MZ = 110574
K = 0.35256  # cạnh vùng phủ (m) trên mỗi mét độ cao camera Earth Studio


def m(lon, lat):
    return (round((lon - LON0) * MX, 1), round(-(lat - LAT0) * MZ, 1))


def r1(pts):
    return [[round(x, 1), round(z, 1)] for x, z in pts]


# ---------------- ảnh vệ tinh: ô xa (to) vẽ trước, ô gần (nhỏ) vẽ sau ----------------
tiles = sorted(cfg["tiles"], key=lambda t: -t["alt"])
tile_out = [{"file": f"earth/{t['id']}.jpg", "c": list(m(*t["c"])), "size": round(t["alt"] * K, 1)} for t in tiles]
for t in tile_out:
    if not (folder / t["file"]).exists():
        print("THIẾU ẢNH", t["file"], "— đổi tên ảnh Earth Studio theo id ô (vd T0.jpg) rồi chạy lại")

# ---------------- đường chính OSM cho luồng xe ----------------
roads = []
rp = folder / "osm" / "roads.json"
if rp.exists():
    for e in json.loads(rp.read_text(encoding="utf-8"))["elements"]:
        k = e.get("tags", {}).get("highway")
        line = LineString([m(p["lon"], p["lat"]) for p in e["geometry"]]).simplify(6)
        if line.length < 250:
            continue
        roads.append({"k": {"motorway": 3, "trunk": 3, "primary": 2, "secondary": 1}.get(k, 1), "p": r1(line.coords)})

# ---------------- lộ trình OSRM (km thật) ----------------
routes = {}
for name in cfg.get("routes", []):
    f = folder / "osm" / f"route-{name}.json"
    if not f.exists():
        print("THIẾU lộ trình", f)
        continue
    r = json.loads(f.read_text(encoding="utf-8"))["routes"][0]
    line = LineString([m(x, y) for x, y in r["geometry"]["coordinates"]]).simplify(4)
    routes[name] = {"km": round(r["distance"] / 1000, 1), "p": r1(line.coords)}

poi = {k: list(m(*v["c"])) for k, v in cfg["poi"].items()}

# ---------------- ranh khu đất + hệ trục dải đất ----------------
site = cfg["site"]
POLY = Polygon([m(*p) for p in site["polygon"]])
if not POLY.is_valid:
    POLY = POLY.buffer(0)
PARK = Polygon([m(*p) for p in site["park"]]) if site.get("park") else None
area = POLY.area / 1e4
off = site.get("areaHaOfficial")
print(f"diện tích ranh: {area:.2f} ha" + (f" (chính thức {off} ha, lệch {abs(area - off) / off * 100:.1f}%)" if off else ""))
if off and abs(area - off) / off > 0.05:
    print("  CẢNH BÁO: lệch > 5% — xem lại toạ độ ranh")

# trục u = cạnh dài của hình chữ nhật bao nhỏ nhất, v = vuông góc (hướng vào trong đất, xa phía nước)
rect = list(POLY.minimum_rotated_rectangle.exterior.coords)[:4]
e0 = np.array(rect[1]) - np.array(rect[0])
e1 = np.array(rect[2]) - np.array(rect[1])
T = e0 if np.linalg.norm(e0) >= np.linalg.norm(e1) else e1
T = T / np.linalg.norm(T)
if T[1] < 0 or (abs(T[1]) < 1e-6 and T[0] < 0):
    T = -T  # u chạy bắc → nam
N = np.array([-T[1], T[0]])
water = {"east": (1, 0), "west": (-1, 0), "north": (0, -1), "south": (0, 1)}.get(site.get("waterSide", ""), None)
if water is not None and N @ np.array(water) > 0:
    N = -N  # v dương = đi vào đất liền, xa nước
proj_u = [np.array(p) @ T for p in POLY.exterior.coords]
proj_v = [np.array(p) @ N for p in POLY.exterior.coords]
A0 = T * min(proj_u) + N * min(proj_v)
LEN = max(proj_u) - min(proj_u)
WID = max(proj_v) - min(proj_v)
ANG = math.atan2(T[1], T[0])


def uv2w(u, v):
    p = A0 + T * u + N * v
    return float(p[0]), float(p[1])


def span_v(u, shape):
    seg = LineString([uv2w(u, -50), uv2w(u, WID + 50)]).intersection(shape)
    if seg.is_empty:
        return None
    vs = [(np.array(c) - A0) @ N for g in getattr(seg, "geoms", [seg]) for c in g.coords]
    return min(vs), max(vs)


# ---------------- đường nội khu ----------------
site_roads = []


def add_road(pts, w, k):
    if len(pts) >= 2:
        site_roads.append({"p": r1(pts), "w": w, "k": k})


add_road(list(POLY.buffer(-14, join_style=2).exterior.coords), 14, "main")
spine = []
for i in range(41):
    u = LEN * i / 40
    s = span_v(u, POLY.buffer(-14))
    if s:
        spine.append(uv2w(u, (s[0] + s[1]) / 2))
add_road(spine, 16, "main")
step = site.get("crossStreetEvery", 190)
cross_us = list(np.arange(step, LEN - step * 0.4, step))
for cu in cross_us:
    seg = LineString([uv2w(cu, -50), uv2w(cu, WID + 50)]).intersection(POLY.buffer(-14))
    if not seg.is_empty:
        g = seg if seg.geom_type == "LineString" else max(seg.geoms, key=lambda x: x.length)
        add_road(list(g.coords), 11, "local")
if site.get("promenade"):
    # bám mép ranh phía nước, lùi ra ngoài 8 m
    edge = []
    for u in np.linspace(LEN * 0.01, LEN * 0.99, 40):
        sv = span_v(u, POLY)
        if sv:
            edge.append(uv2w(u, sv[0] - 8))
    add_road(edge, 9, "prom")

# ---------------- tòa nhà: lưới mịn → chọn tham lam, không chồng lấn, tránh đường ----------------
groups = site["towers"]
perp = site.get("orientation", "perpendicular") == "perpendicular"
gap = site.get("gap", 16)  # khoảng hở tối thiểu giữa 2 tòa (m)
inner = POLY.buffer(-20)
road_geo = [LineString(r["p"]).buffer(r["w"] / 2 + 4) for r in site_roads if r["k"] != "prom"]


def footprint(u, v, g):
    fw, fd = (g["d"], g["w"]) if perp else (g["w"], g["d"])  # theo u, v
    return Polygon([uv2w(u + du, v + dv) for du, dv in [(-fw / 2, -fd / 2), (fw / 2, -fd / 2), (fw / 2, fd / 2), (-fw / 2, fd / 2)]])


towers, rects = [], []
need = sum(g["count"] for g in groups)
for g in sorted(groups, key=lambda g: not g.get("nearWater")):
    cands = []
    for u in np.arange(0, LEN, 8):
        for v in np.arange(0, WID, 8):
            fp = footprint(u, v, g)
            if inner.contains(fp) and not any(r.intersects(fp) for r in road_geo):
                cands.append((float(u), float(v), fp))
    picked = []
    if g.get("nearWater"):
        # dãy thấp tầng sát nước: đi dọc bờ, mỗi tòa chọn vị trí sát nước nhất còn trống
        cands.sort(key=lambda c: (c[1], c[0]))
    while len(picked) < g["count"]:
        ok = [c for c in cands if all(c[2].distance(r) >= gap for r in rects)]
        if not ok:
            break
        if g.get("nearWater"):
            c = min(ok, key=lambda c: c[1] + (0 if not picked else -0.0))
        elif not rects:
            c = ok[0]
        else:
            # điểm xa nhất so với các tòa đã có → rải đều khắp ranh
            c = max(ok, key=lambda c: min(c[2].centroid.distance(r.centroid) for r in rects))
        picked.append(c)
        rects.append(c[2])
    for u, v, fp in picked:
        x, z = fp.centroid.x, fp.centroid.y
        towers.append({"x": round(x, 1), "z": round(z, 1), "a": round(ANG + (math.pi / 2 if perp else 0), 4), "w": g["w"], "d": g["d"], "f": g["floors"], "seed": (100 if g.get("nearWater") else 0) + len(towers), "u": round(u, 1)})
    if len(picked) < g["count"]:
        print(f"  CẢNH BÁO: nhóm {g['floors']} tầng chỉ đặt được {len(picked)}/{g['count']} — giảm 'gap'/'crossStreetEvery' hoặc kiểm tra kích thước")
print("tòa:", {g["floors"]: sum(1 for t in towers if t["f"] == g["floors"]) for g in groups}, "cần", need)

# ---------------- hồ bơi / quảng trường ở các ô trống giữa tòa ----------------
pools, plazas = [], []
edges = [0] + cross_us + [LEN]
for bi in range(len(edges) - 1):
    um = (edges[bi] + edges[bi + 1]) / 2
    s = span_v(um, POLY.buffer(-30))
    if not s:
        continue
    for k, vc in enumerate(((s[0] * 3 + s[1]) / 4, (s[0] + s[1] * 3) / 4)):
        x, z = uv2w(um, vc)
        if any(math.hypot(x - t["x"], z - t["z"]) < 45 for t in towers):
            continue
        if (bi + k) % 2 == 0:
            pools.append({"x": round(x, 1), "z": round(z, 1), "a": round(ANG, 4), "w": 46, "d": 18})
        else:
            plazas.append({"x": round(x, 1), "z": round(z, 1), "r": 22})

# bờ nước: cạnh ranh phía nước (dùng cho điểm máy quay quỹ đạo thấp)
coast = [uv2w(u, (span_v(u, POLY) or (0, 0))[0] - 10) for u in (LEN * 0.02, LEN * 0.35, LEN * 0.7, LEN * 0.98)]

scene = {
    "origin": [LON0, LAT0],
    "tiles": tile_out,
    "roads": roads,
    "routes": routes,
    "poi": poi,
    "coast": r1(coast),
    "towers": towers,
    "lots": [],
    "site": {
        "poly": r1(list(POLY.exterior.coords)[:-1]),
        "tip": r1(list(PARK.exterior.coords)[:-1]) if PARK else [],
        "roads": site_roads,
        "pools": pools,
        "plazas": plazas,
        "axis": {"o": [round(float(A0[0]), 1), round(float(A0[1]), 1)], "t": [round(float(T[0]), 5), round(float(T[1]), 5)], "len": round(LEN, 1)},
        "areaHa": round(area, 2),
    },
}
(folder / "scene.json").write_text(json.dumps(scene, separators=(",", ":")), encoding="utf-8")
print(f"roads {len(roads)}, routes { {k: v['km'] for k, v in routes.items()} }, pools {len(pools)}, plazas {len(plazas)} -> {folder / 'scene.json'}")

# ---------------- ảnh kiểm tra trên ô vệ tinh nhỏ nhất phủ khu đất ----------------
try:
    from PIL import Image, ImageDraw

    bx0, bz0, bx1, bz1 = POLY.bounds
    cover = [t for t in tile_out if (folder / t["file"]).exists() and t["c"][0] - t["size"] / 2 < bx0 and bx1 < t["c"][0] + t["size"] / 2 and t["c"][1] - t["size"] / 2 < bz0 and bz1 < t["c"][1] + t["size"] / 2]
    if cover:
        t = min(cover, key=lambda t: t["size"])
        im = Image.open(folder / t["file"]).convert("RGB")
        W = im.size[0]
        mpp = t["size"] / W

        def px(p):
            return ((p[0] - t["c"][0]) / mpp + W / 2, (p[1] - t["c"][1]) / mpp + W / 2)

        d = ImageDraw.Draw(im)
        d.polygon([px(p) for p in POLY.exterior.coords], outline=(255, 255, 255), width=3)
        if PARK:
            d.polygon([px(p) for p in PARK.exterior.coords], outline=(0, 255, 0), width=3)
        for r in site_roads:
            d.line([px(p) for p in r["p"]], fill={"main": (255, 200, 0), "local": (255, 120, 0), "prom": (0, 200, 255)}[r["k"]], width=max(2, int(r["w"] / mpp)))
        for tw in towers:
            ca, sa = math.cos(tw["a"]), math.sin(tw["a"])
            pts = [px((tw["x"] + sx * tw["w"] / 2 * ca - sz * tw["d"] / 2 * sa, tw["z"] + sx * tw["w"] / 2 * sa + sz * tw["d"] / 2 * ca)) for sx, sz in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
            d.polygon(pts, fill=(255, 60, 60) if tw["f"] >= 15 else (60, 160, 255))
        bb = [px(p) for p in POLY.buffer(250).exterior.coords]
        xs, ys = [p[0] for p in bb], [p[1] for p in bb]
        crop = (max(0, min(xs)), max(0, min(ys)), min(W, max(xs)), min(W, max(ys)))
        Path("out").mkdir(exist_ok=True)
        im.crop(crop).save(f"out/{slug}-layout.jpg", quality=88)
        print("ảnh kiểm tra -> out/" + slug + "-layout.jpg")
except Exception as e:  # ảnh kiểm tra chỉ để soát, không chặn quy trình
    print("không vẽ được ảnh kiểm tra:", e)
