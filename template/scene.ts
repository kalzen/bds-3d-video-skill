import { interpolate } from "remotion";
import * as THREE from "three";
import cuesJson from "../../../public/videos/__SLUG__/cues.json";
import sceneJson from "../../../public/videos/__SLUG__/scene.json";
import { clamp, cueAt, type Cues, EASE } from "./kit-lite";

/**
 * Dữ liệu và máy quay cho video MIK Vũ Yên.
 * Toạ độ thế giới: mét, gốc O = (106.725, 20.855); x = đông, z = nam, y = độ cao.
 * Mặt đất là ảnh vệ tinh Google Earth Studio (nhìn thẳng xuống), đường và lộ trình lấy từ OpenStreetMap/OSRM.
 */
export const cues = cuesJson as Cues;
export const A = (id: string, word?: string): number => cueAt(cues, id, word);

export type XZ = [number, number];
export type Tower = { x: number; z: number; a: number; w: number; d: number; f: number; seed: number };
export type Lot = { x: number; z: number; a: number; w: number; d: number };
export const S = sceneJson as unknown as {
  tiles: { file: string; c: XZ; size: number }[];
  roads: { k: number; p: XZ[] }[];
  routes: Record<string, { km: number; p: XZ[] }>;
  poi: Record<string, XZ>;
  coast: XZ[];
  towers: Tower[];
  lots: Lot[];
  site: Site;
};
export type SiteRoad = { p: XZ[]; w: number; k: "main" | "local" | "prom" };
export type Site = {
  poly: XZ[];
  tip: XZ[];
  roads: SiteRoad[];
  pools: { x: number; z: number; a: number; w: number; d: number }[];
  plazas: { x: number; z: number; r: number }[];
  axis: { o: XZ; t: XZ; len: number };
  areaHa: number;
};

export const W = 1080;
export const H = 1920;
export const FOV = 38;
export const FLOOR = 3.25;

/** Tâm dải dự án (trung bình các tòa). */
export const SITE: XZ = (() => {
  const t = S.towers;
  return [t.reduce((s, v) => s + v.x, 0) / t.length, t.reduce((s, v) => s + v.z, 0) / t.length];
})();

/* ---------------- máy quay ----------------
 * Mỗi khoá: điểm nhìn (x,z) trên mặt đất, khoảng cách tới điểm nhìn (m), góc ngẩng (độ, 90 = nhìn thẳng xuống), hướng (độ, 0 = nhìn về phía bắc).
 */
export type Key = { at: number; x: number; z: number; dist: number; pitch: number; yaw: number; ease?: "inOut" | "out" | "linear" };
const k = (at: number, p: XZ, dist: number, pitch: number, yaw: number, ease?: Key["ease"]): Key => ({ at, x: p[0], z: p[1], dist, pitch, yaw, ease });
const mix = (a: XZ, b: XZ, t: number): XZ => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

export const KEYS = (): Key[] => {
  const P = S.poi;
  const nh = P.center;
  const vw = P.vinwonders;
  const cb = P.airport;
  const vc = P.vincom;
  const end = cues.total;
  const pools = S.site.pools;
  const pl = pools[Math.floor(pools.length / 2)];
  const POOL: XZ = pl ? [pl.x, pl.z] : SITE;
  const prom = S.site.roads.find((r) => r.k === "prom")?.p ?? S.coast;
  const PROM_MID = prom[Math.floor(prom.length * 0.55)];
  const PROM_S = prom[Math.floor(prom.length * 0.85)];
  const ISLE: XZ = [1500, -1500];
  return [
    // hook: trên trung tâm thành phố, nhìn gần thẳng xuống, luồng xe chạy khắp nơi
    k(0, nh, 5200, 84, 0),
    k(A("hook") + 1.2, mix(nh, SITE, 0.12), 4600, 80, 4),
    // bay theo lộ trình về đảo
    k(A("intro") - 0.4, mix(nh, SITE, 0.72), 6200, 66, 22),
    // xuống dải dự án ven sông, tháp mọc lên
    k(A("intro", "thanh"), SITE, 2700, 52, -18),
    k(A("s1") - 0.2, SITE, 1600, 34, 8),
    // quỹ đạo thấp giữa các tòa
    k(A("s1", "muoi") + 0.6, mix(SITE, S.coast[1], 0.35), 760, 16, 128),
    // sân trong: hồ bơi, cây xanh (máy quay hạ thấp)
    k(A("green") + 0.4, POOL, 420, 30, 165),
    k(A("green", "san") + 0.2, POOL, 300, 20, 215),
    // dọc đường dạo ven sông, nhìn ngược lên phía bắc
    k(A("river") + 0.5, PROM_MID, 380, 11, 330),
    k(A("river", "bach") + 0.4, PROM_S, 620, 16, 312),
    // VinWonders, bến du thuyền, học viện cưỡi ngựa
    k(A("a1", "vinwonders") + 0.2, mix(vw, P.marina, 0.5), 1500, 52, 295),
    k(A("a1", "ngua"), mix(vw, P.horse, 0.6), 1700, 56, 280),
    // sân golf, phố đi bộ: lùi ra toàn đảo
    k(A("a1b", "golf"), mix(vw, P.golf, 0.55), 3600, 62, 262),
    k(A("edu") + 0.4, ISLE, 6200, 68, 246),
    // Vincom rồi Cát Bi: lùi ra toàn cảnh
    k(A("a2", "vincom") + 0.3, mix(SITE, vc, 0.55), 5600, 62, 222),
    k(A("a2", "cat") + 0.4, mix(SITE, cb, 0.48), 11500, 74, 196),
    // quay lại dự án: hoàng hôn, quỹ đạo
    k(A("b1") + 0.6, SITE, 1500, 30, 150),
    k(A("why") + 0.3, SITE, 1250, 24, 118),
    k(A("end") - 0.2, SITE, 2300, 44, 92),
    k(end, SITE, 2700, 50, 70, "linear"),
  ];
};

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export type Cam = { x: number; z: number; dist: number; pitch: number; yaw: number };
export const camAt = (t: number, keys: Key[] = KEYS()): Cam => {
  if (t <= keys[0].at) return keys[0];
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (t >= a.at && t <= b.at) {
      const u = b.at === a.at ? 1 : interpolate(t, [a.at, b.at], [0, 1], { ...clamp, easing: EASE[b.ease ?? "inOut"] });
      return {
        x: lerp(a.x, b.x, u),
        z: lerp(a.z, b.z, u),
        dist: Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), u)),
        pitch: lerp(a.pitch, b.pitch, u),
        yaw: lerp(a.yaw, b.yaw, u),
      };
    }
  }
  return keys[keys.length - 1];
};

/** Vị trí máy quay và điểm nhìn trong thế giới. */
export const camPose = (c: Cam): { pos: THREE.Vector3; target: THREE.Vector3 } => {
  const p = THREE.MathUtils.degToRad(Math.min(c.pitch, 88.5));
  const y = THREE.MathUtils.degToRad(c.yaw);
  const fx = Math.sin(y);
  const fz = -Math.cos(y);
  const target = new THREE.Vector3(c.x, 0, c.z);
  const pos = new THREE.Vector3(c.x - fx * c.dist * Math.cos(p), c.dist * Math.sin(p), c.z - fz * c.dist * Math.cos(p));
  return { pos, target };
};

const scratch = new THREE.PerspectiveCamera(FOV, W / H, 5, 60000);
/** Máy quay three.js dựng từ thời điểm t (dùng chung cho cảnh 3D và lớp nhãn HTML). */
export const cameraAt = (t: number, cam: THREE.PerspectiveCamera = scratch): THREE.PerspectiveCamera => {
  const { pos, target } = camPose(camAt(t));
  cam.fov = FOV;
  cam.aspect = W / H;
  cam.near = Math.max(2, pos.y * 0.02);
  cam.far = 70000;
  cam.position.copy(pos);
  cam.up.set(0, 1, 0);
  cam.lookAt(target);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  return cam;
};

/** Chiếu điểm (x, độ cao, z) ra toạ độ màn hình 1080×1920; `on` = nằm trước máy quay và trong khung. */
export const project = (t: number, x: number, y: number, z: number): { sx: number; sy: number; on: boolean; depth: number } => {
  const cam = cameraAt(t);
  const v = new THREE.Vector3(x, y, z).project(cam);
  const depth = cam.position.distanceTo(new THREE.Vector3(x, y, z));
  return { sx: (v.x * 0.5 + 0.5) * W, sy: (-v.y * 0.5 + 0.5) * H, on: v.z < 1 && Math.abs(v.x) < 1.3 && Math.abs(v.y) < 1.3, depth };
};

/** Thời điểm các tòa mọc lên (giây) theo thứ tự từ bắc xuống nam. */
export const RISE_AT = (): number => A("intro", "thanh") - 1.2;

export const seeded = (seed: number): number => {
  const v = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
