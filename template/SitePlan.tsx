import React, { useMemo } from "react";
import * as THREE from "three";
import { S, seeded, type Tower, type XZ } from "./scene";

/**
 * Mặt bằng cảnh quan toàn khu 47,3 ha (ranh theo bản đồ vị trí chính thức, khớp ảnh vệ tinh):
 * đường nội khu có vỉa hè + vạch kẻ, sân lát quanh chân tháp, sân trong có hồ bơi, quảng trường đài phun,
 * lối dạo cong, đường chạy bộ ven sông, công viên mũi đảo; cây xanh, hàng cọ, cột đèn dựng 3D.
 */

const site = S.site;

/* ---------------- hình học phẳng ---------------- */

const inPoly = (p: XZ, poly: XZ[]): boolean => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
};

const segDist = (p: XZ, a: XZ, b: XZ): number => {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const l = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
};
const lineDist = (p: XZ, line: XZ[]): number => {
  let d = Infinity;
  for (let i = 1; i < line.length; i++) d = Math.min(d, segDist(p, line[i - 1], line[i]));
  return d;
};

/** Hình chữ nhật xoay của chân tháp (local x = trục dài theo góc a). */
const towerCorners = (t: Tower, padW: number, padD: number): XZ[] => {
  const ca = Math.cos(t.a);
  const sa = Math.sin(t.a);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([sx, sz]) => {
    const lx = (sx * (t.w + padW)) / 2;
    const lz = (sz * (t.d + padD)) / 2;
    return [t.x + lx * ca - lz * sa, t.z + lx * sa + lz * ca] as XZ;
  });
};

/** Lấy mẫu dọc polyline mỗi `step` mét: điểm + hướng. */
const sampleLine = (line: XZ[], step: number): { p: XZ; d: XZ }[] => {
  const out: { p: XZ; d: XZ }[] = [];
  let carry = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1];
    const b = line[i];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-6) continue;
    const d: XZ = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    for (let s = carry; s < L; s += step) out.push({ p: [a[0] + d[0] * s, a[1] + d[1] * s], d });
    carry = (((carry - L) % step) + step) % step;
  }
  return out;
};

/* ---------------- vùng bao + ánh xạ ra canvas ---------------- */

const all: XZ[] = [...site.poly, ...site.tip, ...site.roads.filter((r) => r.k === "prom").flatMap((r) => r.p)];
const PAD = 30;
const BX0 = Math.min(...all.map((p) => p[0])) - PAD;
const BX1 = Math.max(...all.map((p) => p[0])) + PAD;
const BZ0 = Math.min(...all.map((p) => p[1])) - PAD;
const BZ1 = Math.max(...all.map((p) => p[1])) + PAD;
const PPM = 4096 / (BZ1 - BZ0); // điểm ảnh mỗi mét
const CW = Math.ceil((BX1 - BX0) * PPM);
const CH = 4096;
const cx = (x: number): number => (x - BX0) * PPM;
const cz = (z: number): number => (z - BZ0) * PPM;

const pathPoly = (g: CanvasRenderingContext2D, poly: XZ[]): void => {
  g.beginPath();
  poly.forEach((p, i) => (i ? g.lineTo(cx(p[0]), cz(p[1])) : g.moveTo(cx(p[0]), cz(p[1]))));
  g.closePath();
};
const pathLine = (g: CanvasRenderingContext2D, line: XZ[]): void => {
  g.beginPath();
  line.forEach((p, i) => (i ? g.lineTo(cx(p[0]), cz(p[1])) : g.moveTo(cx(p[0]), cz(p[1]))));
};

const drawPlan = (): { map: THREE.Texture; emissive: THREE.Texture } => {
  const c = document.createElement("canvas");
  c.width = CW;
  c.height = CH;
  const e = document.createElement("canvas");
  e.width = CW;
  e.height = CH;
  const g = c.getContext("2d")!;
  const ge = e.getContext("2d")!;
  ge.fillStyle = "#000";
  ge.fillRect(0, 0, CW, CH);
  const towers = S.towers;
  const roads = site.roads;

  // nền: cỏ trong ranh + công viên mũi đảo
  for (const [poly, col] of [
    [site.poly, "#4f7c45"],
    [site.tip, "#5b8a4c"],
  ] as const) {
    pathPoly(g, poly as XZ[]);
    g.fillStyle = col;
    g.fill();
  }
  // vân cỏ cắt sọc + vệt đốm
  g.save();
  pathPoly(g, site.poly);
  g.clip();
  for (let i = 0; i < 900; i++) {
    const x = seeded(i * 3 + 1) * CW;
    const y = seeded(i * 3 + 2) * CH;
    const r = (8 + seeded(i * 3 + 3) * 30) * PPM;
    g.fillStyle = i % 2 ? "rgba(120,170,90,0.10)" : "rgba(20,50,25,0.10)";
    g.beginPath();
    g.ellipse(x, y, r, r * 0.6, seeded(i) * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();

  // lối dạo cong trong các sân (giữa các tháp)
  g.save();
  pathPoly(g, site.poly);
  g.clip();
  g.strokeStyle = "#e6dcc8";
  g.lineCap = "round";
  for (let i = 0; i < towers.length; i++) {
    const a = towers[i];
    const b = towers[(i + 1) % towers.length];
    if (Math.hypot(a.x - b.x, a.z - b.z) > 180) continue;
    const mx = (a.x + b.x) / 2 + (seeded(i + 40) - 0.5) * 60;
    const mz = (a.z + b.z) / 2 + (seeded(i + 80) - 0.5) * 60;
    g.lineWidth = 3.2 * PPM;
    g.beginPath();
    g.moveTo(cx(a.x), cz(a.z));
    g.quadraticCurveTo(cx(mx), cz(mz), cx(b.x), cz(b.z));
    g.stroke();
    // đèn lối dạo
    ge.fillStyle = "rgba(255,214,150,0.95)";
    for (let s = 0.08; s < 0.95; s += 0.07) {
      const x = (1 - s) * (1 - s) * a.x + 2 * (1 - s) * s * mx + s * s * b.x;
      const z = (1 - s) * (1 - s) * a.z + 2 * (1 - s) * s * mz + s * s * b.z;
      ge.beginPath();
      ge.arc(cx(x + 2.5), cz(z), 0.9 * PPM, 0, Math.PI * 2);
      ge.fill();
    }
  }
  // lối dạo hình vòng trong công viên mũi đảo
  g.restore();
  g.save();
  pathPoly(g, site.tip);
  g.clip();
  const tc: XZ = [site.tip.reduce((s, p) => s + p[0], 0) / site.tip.length, site.tip.reduce((s, p) => s + p[1], 0) / site.tip.length];
  g.strokeStyle = "#e9dfcc";
  g.lineWidth = 3.5 * PPM;
  for (const r of [26, 55, 85]) {
    g.beginPath();
    g.ellipse(cx(tc[0]), cz(tc[1]), r * PPM, r * 0.7 * PPM, 0.6, 0, Math.PI * 2);
    g.stroke();
    ge.strokeStyle = "rgba(255,210,140,0.35)";
    ge.lineWidth = 1 * PPM;
    ge.setLineDash([1 * PPM, 9 * PPM]);
    ge.beginPath();
    ge.ellipse(cx(tc[0]), cz(tc[1]), r * PPM, r * 0.7 * PPM, 0.6, 0, Math.PI * 2);
    ge.stroke();
    ge.setLineDash([]);
  }
  g.restore();

  // đường: vỉa hè -> mặt nhựa -> vạch kẻ; đường chạy ven sông màu đỏ gạch
  for (const r of roads) {
    if (r.k === "prom") {
      g.lineJoin = "round";
      pathLine(g, r.p);
      g.strokeStyle = "#5e8f4f";
      g.lineWidth = (r.w + 10) * PPM;
      g.stroke();
      g.strokeStyle = "#b45a42";
      g.lineWidth = r.w * PPM;
      g.stroke();
      g.strokeStyle = "rgba(255,255,255,0.75)";
      g.lineWidth = 0.4 * PPM;
      g.setLineDash([]);
      for (const off of [-0.32, 0.32]) {
        g.save();
        g.translate(off * r.w * PPM * 0.7, 0);
        pathLine(g, r.p);
        g.stroke();
        g.restore();
      }
      continue;
    }
    g.lineJoin = "round";
    g.lineCap = "round";
    pathLine(g, r.p);
    g.strokeStyle = "#d8d1c3";
    g.lineWidth = (r.w + 9) * PPM;
    g.stroke();
    g.strokeStyle = "#3c3f47";
    g.lineWidth = r.w * PPM;
    g.stroke();
    if (r.k === "main") {
      g.strokeStyle = "rgba(255,255,255,0.8)";
      g.lineWidth = 0.35 * PPM;
      g.setLineDash([4 * PPM, 5 * PPM]);
      pathLine(g, r.p);
      g.stroke();
      g.setLineDash([]);
      // dải phân cách xanh trên trục chính rộng
      if (r.w >= 16) {
        g.strokeStyle = "#5d8f4c";
        g.lineWidth = 2.4 * PPM;
        pathLine(g, r.p);
        g.stroke();
      }
    }
    // ánh đèn đường hắt xuống mặt đường (emissive): chấm sáng hai bên mỗi 28 m
    for (const s of sampleLine(r.p, 28)) {
      for (const side of [-1, 1]) {
        const off = (r.w / 2 + 2) * side;
        const x = s.p[0] - s.d[1] * off;
        const z = s.p[1] + s.d[0] * off;
        const gr = ge.createRadialGradient(cx(x), cz(z), 0, cx(x), cz(z), 9 * PPM);
        gr.addColorStop(0, "rgba(255,200,130,0.55)");
        gr.addColorStop(1, "rgba(255,200,130,0)");
        ge.fillStyle = gr;
        ge.fillRect(cx(x) - 9 * PPM, cz(z) - 9 * PPM, 18 * PPM, 18 * PPM);
      }
    }
  }

  // sân lát quanh chân tháp + lối vào
  for (const t of towers) {
    pathPoly(g, towerCorners(t, 26, 30));
    g.fillStyle = "#cfc5b2";
    g.fill();
    g.strokeStyle = "rgba(150,135,110,0.6)";
    g.lineWidth = 0.6 * PPM;
    g.stroke();
    // ô lát
    g.save();
    pathPoly(g, towerCorners(t, 26, 30));
    g.clip();
    g.strokeStyle = "rgba(170,155,130,0.35)";
    g.lineWidth = 0.25 * PPM;
    const [p0] = towerCorners(t, 26, 30);
    for (let k = -80; k <= 80; k += 4) {
      g.beginPath();
      g.moveTo(cx(p0[0] + k), cz(p0[1] - 80));
      g.lineTo(cx(p0[0] + k), cz(p0[1] + 120));
      g.stroke();
    }
    g.restore();
    // bồn cây quanh sân
    for (let k = 0; k < 10; k++) {
      const corners = towerCorners(t, 22, 26);
      const a = corners[k % 4];
      const b = corners[(k + 1) % 4];
      const s = seeded(t.seed * 13 + k);
      g.fillStyle = k % 3 ? "#6e9a52" : "#a8607a";
      g.beginPath();
      g.ellipse(cx(a[0] + (b[0] - a[0]) * s), cz(a[1] + (b[1] - a[1]) * s), 2.6 * PPM, 1.6 * PPM, s * 3, 0, Math.PI * 2);
      g.fill();
    }
  }

  // hồ bơi: sàn gỗ + nước + làn bơi
  for (const p of site.pools) {
    g.save();
    g.translate(cx(p.x), cz(p.z));
    g.rotate(p.a);
    g.fillStyle = "#a57b55";
    g.beginPath();
    g.roundRect((-p.w / 2 - 6) * PPM, (-p.d / 2 - 6) * PPM, (p.w + 12) * PPM, (p.d + 12) * PPM, 4 * PPM);
    g.fill();
    const wg = g.createLinearGradient(0, (-p.d / 2) * PPM, 0, (p.d / 2) * PPM);
    wg.addColorStop(0, "#5fe0f5");
    wg.addColorStop(1, "#1aa3c9");
    g.fillStyle = wg;
    g.beginPath();
    g.roundRect((-p.w / 2) * PPM, (-p.d / 2) * PPM, p.w * PPM, p.d * PPM, 5 * PPM);
    g.fill();
    g.strokeStyle = "rgba(255,255,255,0.5)";
    g.lineWidth = 0.25 * PPM;
    for (let k = -2; k <= 2; k++) {
      g.beginPath();
      g.moveTo((-p.w / 2 + 3) * PPM, k * 3 * PPM);
      g.lineTo((p.w / 2 - 3) * PPM, k * 3 * PPM);
      g.stroke();
    }
    // ghế tắm nắng
    g.fillStyle = "#f4efe6";
    for (let k = 0; k < 8; k++) g.fillRect((-p.w / 2 + 3 + k * 5.4) * PPM, (p.d / 2 + 1.5) * PPM, 1.4 * PPM, 3 * PPM);
    g.restore();
    ge.save();
    ge.translate(cx(p.x), cz(p.z));
    ge.rotate(p.a);
    ge.fillStyle = "rgba(60,210,255,0.95)";
    ge.beginPath();
    ge.roundRect((-p.w / 2) * PPM, (-p.d / 2) * PPM, p.w * PPM, p.d * PPM, 5 * PPM);
    ge.fill();
    ge.restore();
  }

  // quảng trường tròn có đài phun + vòng hoa
  for (const q of site.plazas) {
    g.fillStyle = "#e7dcc6";
    g.beginPath();
    g.arc(cx(q.x), cz(q.z), q.r * PPM, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#b8975e";
    g.lineWidth = 0.7 * PPM;
    for (const k of [0.95, 0.62]) {
      g.beginPath();
      g.arc(cx(q.x), cz(q.z), q.r * k * PPM, 0, Math.PI * 2);
      g.stroke();
    }
    for (let k = 0; k < 16; k++) {
      const an = (k / 16) * Math.PI * 2;
      g.fillStyle = k % 2 ? "#c46b86" : "#e4b74d";
      g.beginPath();
      g.arc(cx(q.x + Math.cos(an) * q.r * 0.8), cz(q.z + Math.sin(an) * q.r * 0.8), 1.3 * PPM, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "#6fd6ef";
    g.beginPath();
    g.arc(cx(q.x), cz(q.z), q.r * 0.35 * PPM, 0, Math.PI * 2);
    g.fill();
    const gr = ge.createRadialGradient(cx(q.x), cz(q.z), 0, cx(q.x), cz(q.z), q.r * PPM);
    gr.addColorStop(0, "rgba(120,230,255,0.95)");
    gr.addColorStop(0.35, "rgba(255,220,160,0.6)");
    gr.addColorStop(1, "rgba(255,200,130,0)");
    ge.fillStyle = gr;
    ge.beginPath();
    ge.arc(cx(q.x), cz(q.z), q.r * PPM, 0, Math.PI * 2);
    ge.fill();
  }

  // viền ranh: gờ đá + vệt sáng vàng mảnh (đánh dấu khu đất)
  pathPoly(g, site.poly);
  g.strokeStyle = "#e9dcc0";
  g.lineWidth = 1.6 * PPM;
  g.stroke();
  pathPoly(ge, site.poly);
  ge.strokeStyle = "rgba(255,206,120,0.9)";
  ge.lineWidth = 1.2 * PPM;
  ge.stroke();

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;
  const emissive = new THREE.CanvasTexture(e);
  emissive.colorSpace = THREE.SRGBColorSpace;
  emissive.anisotropy = 16;
  return { map, emissive };
};

/* ---------------- cây xanh, cọ, cột đèn ---------------- */

type Tree = { p: XZ; s: number; kind: 0 | 1 | 2 | 3 };

const plantTrees = (): Tree[] => {
  const out: Tree[] = [];
  const towers = S.towers;
  const nearTower = (p: XZ, pad: number): boolean =>
    towers.some((t) => {
      const ca = Math.cos(-t.a);
      const sa = Math.sin(-t.a);
      const dx = p[0] - t.x;
      const dz = p[1] - t.z;
      const lx = dx * ca - dz * sa;
      const lz = dx * sa + dz * ca;
      return Math.abs(lx) < t.w / 2 + pad && Math.abs(lz) < t.d / 2 + pad;
    });
  const nearRoad = (p: XZ, pad: number): boolean => site.roads.some((r) => lineDist(p, r.p) < r.w / 2 + pad);
  const nearPool = (p: XZ): boolean => site.pools.some((q) => Math.hypot(p[0] - q.x, p[1] - q.z) < q.w / 2 + 6) || site.plazas.some((q) => Math.hypot(p[0] - q.x, p[1] - q.z) < q.r + 3);
  // cây đường phố hai bên mỗi 13 m
  for (const r of site.roads) {
    if (r.k === "prom") continue;
    sampleLine(r.p, 13).forEach((s, i) => {
      for (const side of [-1, 1]) {
        const off = (r.w / 2 + 5.5) * side;
        const p: XZ = [s.p[0] - s.d[1] * off, s.p[1] + s.d[0] * off];
        if (inPoly(p, site.poly) && !nearTower(p, 14)) out.push({ p, s: 3 + seeded(i * 7 + side) * 1.2, kind: 0 });
      }
    });
  }
  // hàng cọ ven sông
  for (const r of site.roads.filter((x) => x.k === "prom")) {
    sampleLine(r.p, 16).forEach((s, i) => {
      const off = r.w / 2 + 3;
      out.push({ p: [s.p[0] - s.d[1] * off, s.p[1] + s.d[0] * off], s: 1 + seeded(i) * 0.3, kind: 3 });
    });
  }
  // cụm cây trong sân, rải dày ở công viên mũi đảo
  const tryPlant = (n: number, poly: XZ[], seedBase: number, dense: boolean): void => {
    if (poly.length < 3) return;
    const xs = poly.map((p) => p[0]);
    const zs = poly.map((p) => p[1]);
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    const z0 = Math.min(...zs);
    const z1 = Math.max(...zs);
    for (let i = 0; i < n; i++) {
      const p: XZ = [x0 + seeded(seedBase + i * 2) * (x1 - x0), z0 + seeded(seedBase + i * 2 + 1) * (z1 - z0)];
      if (!inPoly(p, poly) || nearTower(p, 16) || nearRoad(p, 5) || nearPool(p)) continue;
      const r = seeded(seedBase + i * 5 + 3);
      out.push({ p, s: (dense ? 3.4 : 2.8) + r * 2.6, kind: r > 0.86 ? 2 : r > 0.4 ? 1 : 0 });
    }
  };
  tryPlant(2600, site.poly, 9000, false);
  tryPlant(700, site.tip, 50000, true);
  return out;
};

const leafA = new THREE.MeshStandardMaterial({ color: "#2f6a3a", roughness: 0.85 });
const leafB = new THREE.MeshStandardMaterial({ color: "#4f9550", roughness: 0.85 });
const bloom = new THREE.MeshStandardMaterial({ color: "#c98d9a", roughness: 0.85 });
const palmLeaf = new THREE.MeshStandardMaterial({ color: "#5a9a44", roughness: 0.8 });
const trunk = new THREE.MeshStandardMaterial({ color: "#5a4433", roughness: 0.9 });
const pole = new THREE.MeshStandardMaterial({ color: "#3b3b40", roughness: 0.6 });
const lampMat = new THREE.MeshBasicMaterial({ color: "#ffdcaa" });
const fountain = new THREE.MeshBasicMaterial({ color: "#bff4ff", transparent: true, opacity: 0.7 });

const buildTrees = (trees: Tree[]) => {
  const crown = new THREE.IcosahedronGeometry(1, 2);
  const palmCrown = new THREE.ConeGeometry(4.2, 2.2, 7);
  const stem = new THREE.CylinderGeometry(0.2, 0.32, 1, 6);
  const mats = [leafA, leafB, bloom];
  const counts = [0, 0, 0, 0];
  trees.forEach((t) => counts[t.kind]++);
  const crowns = mats.map((m, i) => new THREE.InstancedMesh(crown, m, Math.max(1, counts[i])));
  const palms = new THREE.InstancedMesh(palmCrown, palmLeaf, Math.max(1, counts[3]));
  const trunks = new THREE.InstancedMesh(stem, trunk, trees.length);
  const o = new THREE.Object3D();
  const idx = [0, 0, 0, 0];
  trees.forEach((t, i) => {
    const r = seeded(i * 3.7);
    if (t.kind === 3) {
      const h = 9 + r * 3;
      o.position.set(t.p[0], h, t.p[1]);
      o.rotation.set(Math.PI, r * 6, 0);
      o.scale.set(t.s, t.s, t.s);
      o.updateMatrix();
      palms.setMatrixAt(idx[3]++, o.matrix);
      o.position.set(t.p[0], h / 2, t.p[1]);
      o.rotation.set(0, 0, 0);
      o.scale.set(0.9, h, 0.9);
      o.updateMatrix();
      trunks.setMatrixAt(i, o.matrix);
      return;
    }
    const h = t.s * 1.45;
    o.position.set(t.p[0], h, t.p[1]);
    o.rotation.set(0, r * 6, 0);
    o.scale.set(t.s, t.s * (0.85 + r * 0.25), t.s);
    o.updateMatrix();
    crowns[t.kind].setMatrixAt(idx[t.kind]++, o.matrix);
    o.position.set(t.p[0], h / 2, t.p[1]);
    o.rotation.set(0, 0, 0);
    o.scale.set(1, h, 1);
    o.updateMatrix();
    trunks.setMatrixAt(i, o.matrix);
  });
  return { crowns, palms, trunks };
};

const buildLamps = () => {
  const pts: XZ[] = [];
  for (const r of site.roads) {
    for (const s of sampleLine(r.p, r.k === "prom" ? 22 : 28)) {
      for (const side of r.k === "prom" ? [1] : [-1, 1]) {
        const off = (r.w / 2 + 2) * side;
        pts.push([s.p[0] - s.d[1] * off, s.p[1] + s.d[0] * off]);
      }
    }
  }
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.55, 10, 8), lampMat, pts.length);
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.14, 1, 6), pole, pts.length);
  const o = new THREE.Object3D();
  pts.forEach((p, i) => {
    o.position.set(p[0], 3.5, p[1]);
    o.scale.set(1, 7, 1);
    o.updateMatrix();
    poles.setMatrixAt(i, o.matrix);
    o.position.set(p[0], 7.2, p[1]);
    o.scale.set(1, 1, 1);
    o.updateMatrix();
    heads.setMatrixAt(i, o.matrix);
  });
  return { heads, poles };
};

export const SitePlan: React.FC<{ show: number; plant: number; glow: number }> = ({ show, plant, glow }) => {
  const plan = useMemo(() => {
    const tx = drawPlan();
    const mat = new THREE.MeshStandardMaterial({
      map: tx.map,
      emissiveMap: tx.emissive,
      emissive: new THREE.Color("#ffffff"),
      emissiveIntensity: 1,
      roughness: 0.95,
      transparent: true,
      depthWrite: false,
    });
    return mat;
  }, []);
  const trees = useMemo(() => buildTrees(plantTrees()), []);
  const lamps = useMemo(() => buildLamps(), []);
  plan.opacity = show;
  plan.emissiveIntensity = 0.35 + glow * 1.1;
  if (show <= 0.005) return null;
  const w = BX1 - BX0;
  const d = BZ1 - BZ0;
  return (
    <group>
      <mesh position={[(BX0 + BX1) / 2, 0.8, (BZ0 + BZ1) / 2]} rotation={[-Math.PI / 2, 0, 0]} material={plan} renderOrder={20}>
        <planeGeometry args={[w, d]} />
      </mesh>
      {plant > 0.01 ? (
        <group scale={[1, Math.max(0.01, plant), 1]}>
          {trees.crowns.map((m, i) => (
            <primitive key={i} object={m} />
          ))}
          <primitive object={trees.palms} />
          <primitive object={trees.trunks} />
          <primitive object={lamps.poles} />
          <primitive object={lamps.heads} />
          {site.plazas.map((q, i) => (
            <mesh key={i} position={[q.x, 2.2, q.z]} material={fountain}>
              <cylinderGeometry args={[0.6, q.r * 0.3, 4.4, 16, 1, true]} />
            </mesh>
          ))}
        </group>
      ) : null}
    </group>
  );
};

/** Đường nội khu để chạy luồng xe (dùng cùng shader luồng xe của bản đồ). */
export const siteTrafficLines = (): { p: XZ[]; k: number }[] => site.roads.filter((r) => r.k !== "prom").map((r) => ({ p: r.p, k: r.k === "main" ? 2 : 1 }));

/** Tâm khu đất (trọng tâm ranh). */
export const SITE_CENTER: XZ = [site.poly.reduce((s, p) => s + p[0], 0) / site.poly.length, site.poly.reduce((s, p) => s + p[1], 0) / site.poly.length];
