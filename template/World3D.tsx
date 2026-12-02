import { useThree } from "@react-three/fiber";
import React, { useEffect, useMemo, useState } from "react";
import { continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import { A, cameraAt, FLOOR, RISE_AT, S, seeded, SITE, type Tower, type XZ } from "./scene";
import { SitePlan, siteTrafficLines } from "./SitePlan";
import { clamp } from "./kit-lite";
import { interpolate } from "remotion";

const DIR = "videos/__SLUG__/";

/* ============================ tải ảnh vệ tinh ============================ */

const texCache = new Map<string, Promise<THREE.Texture>>();
const loadTex = (url: string): Promise<THREE.Texture> => {
  const hit = texCache.get(url);
  if (hit) return hit;
  const p = new Promise<THREE.Texture>((res, rej) => {
    new THREE.TextureLoader().load(
      url,
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        t.generateMipmaps = true;
        t.minFilter = THREE.LinearMipmapLinearFilter;
        res(t);
      },
      undefined,
      rej,
    );
  });
  texCache.set(url, p);
  return p;
};

const useTextures = (urls: string[]): THREE.Texture[] | null => {
  const [tex, setTex] = useState<THREE.Texture[] | null>(null);
  const [handle] = useState(() => delayRender("Tải ảnh vệ tinh", { timeoutInMilliseconds: 120000 }));
  const { invalidate, gl, scene, camera } = useThree();
  useEffect(() => {
    Promise.all(urls.map(loadTex)).then((t) => {
      t.forEach((x) => gl.initTexture(x));
      setTex(t);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // ThreeCanvas chỉ vẽ lại khi đổi khung hình: sau khi lưới mặt đất gắn vào cảnh phải tự vẽ lại rồi mới nhả render
  useEffect(() => {
    if (!tex) return;
    requestAnimationFrame(() => {
      gl.render(scene, camera);
      invalidate();
      requestAnimationFrame(() => continueRender(handle));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tex]);
  return tex;
};

/** Mặt nạ mềm mép cho ảnh chi tiết + che logo góc phải dưới (ghi nguồn Google Earth hiện riêng trên màn hình). */
const featherMask = (feather: number, hideLogo: boolean): THREE.Texture => {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d")!;
  const img = g.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const u = x / 511;
      const v = y / 511;
      const e = Math.min(u, v, 1 - u, 1 - v);
      let a = feather > 0 ? Math.min(1, e / feather) : 1;
      a = a * a * (3 - 2 * a);
      // logo "Google Earth" nằm khoảng u 0.66–0.94, v 0.82–0.92 (theo ảnh)
      if (hideLogo && u > 0.6 && v > 0.78 && v < 0.95) a = 0;
      const i = (y * 512 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(a * 255);
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
};

export const Ground: React.FC<{ t: number }> = ({ t }) => {
  const tex = useTextures(S.tiles.map((x) => staticFile(DIR + x.file)));
  const mats = useMemo(() => {
    if (!tex) return null;
    return S.tiles.map((tile, i) => {
      const base = i === 0;
      const m = new THREE.MeshBasicMaterial({
        map: tex[i],
        alphaMap: featherMask(base ? 0 : tile.size < 2000 ? 0.12 : 0.07, true),
        transparent: true,
        depthWrite: false,
        depthTest: true,
        fog: true,
        color: new THREE.Color("#ffffff"),
      });
      return m;
    });
  }, [tex]);
  // chỉnh màu: ngày → hoàng hôn xanh tím dần theo thời gian (ảnh vệ tinh tối lại cho đèn nổi lên)
  const dusk = interpolate(t, [0, A("intro"), A("s1"), A("b1"), A("end")], [0.5, 0.58, 0.7, 0.82, 0.9], clamp);
  if (mats) {
    const c = new THREE.Color().setRGB(1 - dusk * 0.52, 1 - dusk * 0.47, 1 - dusk * 0.3);
    mats.forEach((m) => m.color.copy(c));
  }
  if (!mats) return null;
  return (
    <group>
      {S.tiles.map((tile, i) => (
        <mesh key={tile.file} position={[tile.c[0], 0, tile.c[1]]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={i} material={mats[i]}>
          <planeGeometry args={[tile.size, tile.size]} />
        </mesh>
      ))}
    </group>
  );
};

/* ============================ dải sáng (đường xe chạy, lộ trình) ============================ */

type RibbonData = { geo: THREE.BufferGeometry; total: number };

/** Dựng dải phẳng dọc polyline: mỗi đỉnh mang toạ độ tâm, pháp tuyến, phía (-1/1), quãng đường cộng dồn và hạt giống. */
const buildRibbons = (lines: { p: XZ[]; seed: number; k?: number }[]): RibbonData => {
  const center: number[] = [];
  const normal: number[] = [];
  const side: number[] = [];
  const dist: number[] = [];
  const seedA: number[] = [];
  const kA: number[] = [];
  const index: number[] = [];
  let base = 0;
  let total = 0;
  for (const line of lines) {
    const p = line.p;
    if (p.length < 2) continue;
    let d = 0;
    for (let i = 0; i < p.length; i++) {
      if (i > 0) d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      const a = p[Math.max(0, i - 1)];
      const b = p[Math.min(p.length - 1, i + 1)];
      let nx = -(b[1] - a[1]);
      let nz = b[0] - a[0];
      const n = Math.hypot(nx, nz) || 1;
      nx /= n;
      nz /= n;
      for (const s of [-1, 1]) {
        center.push(p[i][0], 0, p[i][1]);
        normal.push(nx, nz);
        side.push(s);
        dist.push(d);
        seedA.push(line.seed);
        kA.push(line.k ?? 1);
      }
      if (i > 0) {
        const v = base + i * 2;
        index.push(v - 2, v - 1, v, v - 1, v + 1, v);
      }
    }
    base += p.length * 2;
    total = Math.max(total, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(center, 3));
  geo.setAttribute("aNormal", new THREE.Float32BufferAttribute(normal, 2));
  geo.setAttribute("aSide", new THREE.Float32BufferAttribute(side, 1));
  geo.setAttribute("aDist", new THREE.Float32BufferAttribute(dist, 1));
  geo.setAttribute("aSeed", new THREE.Float32BufferAttribute(seedA, 1));
  geo.setAttribute("aK", new THREE.Float32BufferAttribute(kA, 1));
  geo.setIndex(index);
  geo.computeBoundingSphere();
  geo.boundingSphere!.radius = 1e6;
  return { geo, total };
};

const RIBBON_VS = /* glsl */ `
  attribute vec2 aNormal; attribute float aSide; attribute float aDist; attribute float aSeed; attribute float aK;
  uniform float uHalfW; uniform float uLift;
  varying float vSide; varying float vDist; varying float vSeed; varying float vK;
  void main(){
    vSide = aSide; vDist = aDist; vSeed = aSeed; vK = aK;
    float hw = uHalfW * (0.55 + 0.25 * aK);
    vec3 p = position + vec3(aNormal.x, 0.0, aNormal.y) * aSide * hw + vec3(0.0, uLift, 0.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

/** Luồng xe: vệt sáng chạy hai chiều, chiều đi trắng vàng (đèn pha), chiều về đỏ cam (đèn hậu). */
const FLOW_FS = /* glsl */ `
  uniform float uTime; uniform float uOpacity; uniform float uScale;
  varying float vSide; varying float vDist; varying float vSeed; varying float vK;
  void main(){
    float dir = vSide > 0.0 ? 1.0 : -1.0;
    float spacing = (420.0 + vSeed * 380.0) * uScale;
    float speed = (210.0 + vSeed * 160.0) * mix(uScale, 1.0, 0.5);
    float ph = mod(vDist * dir - uTime * speed + vSeed * 997.0, spacing);
    float tail = (160.0 + vK * 70.0) * uScale;
    float comet = smoothstep(tail, 0.0, ph) * step(0.0, ph);
    comet = pow(comet, 2.2);
    vec3 head = vSide > 0.0 ? vec3(1.0, 0.86, 0.55) : vec3(1.0, 0.32, 0.18);
    float baseGlow = 0.10 + 0.05 * vK;
    float core = smoothstep(0.0, 0.85, 1.0 - abs(vSide) * 0.9);
    float a = (comet * 1.6 + baseGlow) * core * uOpacity;
    gl_FragColor = vec4(head * a, a);
  }
`;

/** Lộ trình: vẽ dần tới uProgress, đầu sáng chói, có xung chạy dọc. */
const ROUTE_FS = /* glsl */ `
  uniform float uTime; uniform float uProgress; uniform float uOpacity; uniform vec3 uColor;
  varying float vSide; varying float vDist;
  void main(){
    float edge = 1.0 - smoothstep(0.55, 1.0, abs(vSide));
    float drawn = step(vDist, uProgress);
    float head = smoothstep(uProgress - 260.0, uProgress, vDist) * drawn;
    float pulse = 0.5 + 0.5 * sin((vDist - uTime * 900.0) * 0.012);
    float a = drawn * edge * (0.55 + 0.25 * pulse) + head * 1.4 * edge;
    vec3 col = mix(uColor, vec3(1.0, 0.97, 0.9), head * 0.8 + (1.0 - abs(vSide)) * 0.25);
    gl_FragColor = vec4(col * a * uOpacity, a * uOpacity);
  }
`;

export const Flows: React.FC<{ t: number; halfW: number; opacity: number }> = ({ t, halfW, opacity }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: RIBBON_VS,
        fragmentShader: FLOW_FS,
        uniforms: { uTime: { value: 0 }, uOpacity: { value: 1 }, uHalfW: { value: 10 }, uLift: { value: 2 }, uScale: { value: 1 } },
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  const data = useMemo(() => buildRibbons(S.roads.map((r, i) => ({ p: r.p, seed: seeded(i + 7), k: r.k }))), []);
  mat.uniforms.uTime.value = t;
  mat.uniforms.uOpacity.value = opacity;
  mat.uniforms.uHalfW.value = halfW;
  return <mesh geometry={data.geo} material={mat} renderOrder={40} frustumCulled={false} />;
};

/** Luồng xe trên đường nội khu: vệt ngắn, mảnh, sát mặt đường. */
const SiteFlows: React.FC<{ t: number; opacity: number }> = ({ t, opacity }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: RIBBON_VS,
        fragmentShader: FLOW_FS,
        uniforms: { uTime: { value: 0 }, uOpacity: { value: 1 }, uHalfW: { value: 3.2 }, uLift: { value: 1.4 }, uScale: { value: 0.22 } },
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  const data = useMemo(() => buildRibbons(siteTrafficLines().map((r, i) => ({ p: r.p, seed: seeded(i + 300), k: r.k }))), []);
  if (opacity <= 0) return null;
  mat.uniforms.uTime.value = t;
  mat.uniforms.uOpacity.value = opacity * 1.3;
  return <mesh geometry={data.geo} material={mat} renderOrder={41} frustumCulled={false} />;
};

export const Route: React.FC<{ t: number; pts: XZ[]; from: number; to: number; out?: number; halfW: number; color?: string }> = ({
  t,
  pts,
  from,
  to,
  out,
  halfW,
  color = "#f6c35b",
}) => {
  const data = useMemo(() => buildRibbons([{ p: pts, seed: 0 }]), [pts]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: RIBBON_VS,
        fragmentShader: ROUTE_FS,
        uniforms: {
          uTime: { value: 0 },
          uProgress: { value: 0 },
          uOpacity: { value: 1 },
          uHalfW: { value: 20 },
          uLift: { value: 3 },
          uColor: { value: new THREE.Color(color) },
        },
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
      }),
    [color],
  );
  const k = interpolate(t, [from, to], [0, 1], { ...clamp, easing: (x) => 1 - Math.pow(1 - x, 2.4) });
  const op = out === undefined ? 1 : interpolate(t, [out, out + 0.7], [1, 0], clamp);
  if (k <= 0 || op <= 0) return null;
  mat.uniforms.uTime.value = t;
  mat.uniforms.uProgress.value = k * data.total + 1;
  mat.uniforms.uOpacity.value = op;
  mat.uniforms.uHalfW.value = halfW;
  return <mesh geometry={data.geo} material={mat} renderOrder={45} frustumCulled={false} />;
};

/* ============================ tòa nhà ============================ */

/** Kết cấu mặt đứng chi tiết: khung bê tông kem có rãnh, sàn ban công + vệt tối dưới sàn, kính phản chiếu trời hoàng hôn,
 * khung cửa 3 ô, rèm cửa, đèn căn hộ nhiều sắc độ, dải trang trí mỗi 6 tầng, sậm dần ở mép (giả AO). */
const facadeTextures = (seed: number, bays: number, floors: number, terra: boolean): { map: THREE.Texture; emissive: THREE.Texture } => {
  const wall = terra ? "#c87c5d" : "#ece4d6";
  const frame = terra ? "#94452f" : "#d8ccb6";
  const slab = terra ? "#e9dcc8" : "#f7f2e8";
  const cw = 84;
  const ch = 66;
  const c = document.createElement("canvas");
  c.width = bays * cw;
  c.height = floors * ch;
  const e = document.createElement("canvas");
  e.width = c.width;
  e.height = c.height;
  const g = c.getContext("2d")!;
  const ge = e.getContext("2d")!;
  g.fillStyle = wall;
  g.fillRect(0, 0, c.width, c.height);
  ge.fillStyle = "#000";
  ge.fillRect(0, 0, e.width, e.height);
  // trời phản chiếu: kính tầng cao sáng hồng tím, tầng thấp xanh sẫm
  const sky = g.createLinearGradient(0, 0, 0, c.height);
  sky.addColorStop(0, "#6f6a92");
  sky.addColorStop(0.35, "#4d5d86");
  sky.addColorStop(1, "#1d2a3e");
  for (let f = 0; f < floors; f++) {
    const fl = floors - 1 - f; // f = 0 là tầng trên cùng của ảnh
    const y = f * ch;
    for (let b = 0; b < bays; b++) {
      const x = b * cw;
      const r = seeded(seed * 991 + fl * 37 + b * 13);
      const r2 = seeded(seed * 577 + fl * 11 + b * 29);
      const pillar = b % 3 === 0 ? 14 : 6;
      const gx = x + pillar;
      const gw = cw - pillar - 5;
      const gy = y + 9;
      const gh = ch - 22;
      // khoang lùi (tối) phía sau kính
      g.fillStyle = "#1a2232";
      g.fillRect(gx - 2, gy - 2, gw + 4, gh + 4);
      // kính
      g.fillStyle = sky;
      g.fillRect(gx, gy, gw, gh);
      // vệt phản chiếu chéo theo cột
      const refl = g.createLinearGradient(gx, gy, gx + gw, gy + gh);
      const p = (b * 0.17 + seed * 0.3) % 1;
      refl.addColorStop(Math.max(0, p - 0.18), "rgba(255,255,255,0)");
      refl.addColorStop(p, "rgba(255,225,205,0.22)");
      refl.addColorStop(Math.min(1, p + 0.18), "rgba(255,255,255,0)");
      g.fillStyle = refl;
      g.fillRect(gx, gy, gw, gh);
      // đèn trong căn hộ
      const lit = r > 0.46;
      if (lit) {
        const tone = r2 > 0.86 ? [235, 240, 255] : r2 > 0.55 ? [255, 214, 150] : r2 > 0.25 ? [255, 186, 110] : [255, 160, 90];
        const curtain = r2 > 0.4 && r2 < 0.7 ? 0.45 + r * 0.3 : 1; // rèm kéo một phần
        const lw = gw * curtain;
        const lx = r > 0.75 ? gx : gx + gw - lw;
        const lg = ge.createLinearGradient(0, gy, 0, gy + gh);
        lg.addColorStop(0, `rgba(${tone[0]},${tone[1]},${tone[2]},1)`);
        lg.addColorStop(0.6, `rgba(${tone[0]},${tone[1] - 20},${tone[2] - 30},0.75)`);
        lg.addColorStop(1, `rgba(${tone[0]},${tone[1] - 40},${tone[2] - 50},0.45)`);
        ge.fillStyle = lg;
        ge.fillRect(lx + 2, gy + 2, lw - 4, gh - 4);
        g.fillStyle = `rgba(${tone[0]},${tone[1]},${tone[2]},0.55)`;
        g.fillRect(lx + 2, gy + 2, lw - 4, gh - 4);
        // rèm vải sáng mờ
        if (curtain < 1) {
          g.fillStyle = "rgba(236,226,206,0.75)";
          g.fillRect(r > 0.75 ? gx + lw : gx, gy, gw - lw, gh);
          ge.fillStyle = `rgba(${tone[0]},${tone[1]},${tone[2]},0.22)`;
          ge.fillRect(r > 0.75 ? gx + lw : gx, gy, gw - lw, gh);
        }
      } else if (r > 0.3) {
        g.fillStyle = "rgba(226,214,196,0.55)"; // rèm đóng
        g.fillRect(gx, gy, gw, gh);
      }
      // khung cửa 3 ô
      g.fillStyle = "rgba(232,226,214,0.85)";
      g.fillRect(gx + gw / 3 - 1, gy, 2, gh);
      g.fillRect(gx + (2 * gw) / 3 - 1, gy, 2, gh);
      g.fillRect(gx, gy + gh * 0.72, gw, 2);
      // rãnh cột
      if (b % 3 === 0) {
        g.fillStyle = terra ? frame : "rgba(160,148,128,0.55)";
        g.fillRect(x + 4, y, terra ? 6 : 2, ch);
      }
      // lan can kính + sàn ban công + vệt tối dưới sàn
      g.fillStyle = "rgba(190,220,238,0.32)";
      g.fillRect(x, y + ch - 17, cw, 8);
      g.fillStyle = fl % 2 && terra ? frame : slab;
      g.fillRect(x, y + ch - 9, cw, 6);
      g.fillStyle = "rgba(60,50,40,0.35)";
      g.fillRect(x, y + ch - 3, cw, 3);
    }
    // dải trang trí mỗi 6 tầng
    if (fl % 6 === 0 && fl > 0) {
      g.fillStyle = terra ? "#e8dcc6" : frame;
      g.fillRect(0, y + ch - 12, c.width, 12);
      ge.fillStyle = "rgba(255,190,110,0.6)";
      ge.fillRect(0, y + ch - 4, e.width, 2);
    }
  }
  // sậm ở hai mép (giả bóng góc)
  const ao = g.createLinearGradient(0, 0, c.width, 0);
  ao.addColorStop(0, "rgba(30,25,40,0.35)");
  ao.addColorStop(0.06, "rgba(30,25,40,0)");
  ao.addColorStop(0.94, "rgba(30,25,40,0)");
  ao.addColorStop(1, "rgba(30,25,40,0.35)");
  g.fillStyle = ao;
  g.fillRect(0, 0, c.width, c.height);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;
  const emissive = new THREE.CanvasTexture(e);
  emissive.colorSpace = THREE.SRGBColorSpace;
  emissive.anisotropy = 16;
  return { map, emissive };
};

/** Mái tòa: sàn kỹ thuật, lối đi, ô sân thượng xanh. */
const roofTexture = (): THREE.Texture => {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#cfc6b5";
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "rgba(120,110,95,0.35)";
  for (let i = 0; i <= 256; i += 16) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, 256);
    g.moveTo(0, i);
    g.lineTo(256, i);
    g.stroke();
  }
  g.fillStyle = "#4f7a4a";
  g.fillRect(18, 150, 90, 86);
  g.fillRect(148, 20, 90, 86);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

const MAT_CACHE = new Map<string, THREE.Material[]>();
/** Phối màu theo ảnh phối cảnh chính thức: phần lớn tháp gạch nung đỏ đất, xen tháp màu kem. */
const isTerra = (tw: Tower): boolean => tw.f >= 15 && tw.seed % 3 !== 1;
/** Vật liệu 6 mặt hộp: [+x, -x, +y, -y, +z, -z]; mặt dài là ±z (local), mặt hẹp ±x. */
const towerMaterials = (tw: Tower, glow: number): THREE.Material[] => {
  const terra = isTerra(tw);
  const key = `${tw.f}-${tw.seed % 4}-${terra}`;
  let mats = MAT_CACHE.get(key);
  if (!mats) {
    const longBays = Math.round(tw.w / 3.4);
    const shortBays = Math.round(tw.d / 3.4);
    const L = facadeTextures(tw.seed % 4, longBays, tw.f - 3, terra);
    const Sx = facadeTextures(tw.seed % 4 + 50, shortBays, tw.f - 3, terra);
    const mk = (tx: { map: THREE.Texture; emissive: THREE.Texture }) =>
      new THREE.MeshStandardMaterial({
        map: tx.map,
        emissiveMap: tx.emissive,
        emissive: new THREE.Color("#ffc58a"),
        emissiveIntensity: 1.4,
        roughness: 0.38,
        metalness: 0.15,
      });
    const roof = new THREE.MeshStandardMaterial({ map: roofTexture(), roughness: 0.85 });
    mats = [mk(Sx), mk(Sx), roof, roof, mk(L), mk(L)];
    MAT_CACHE.set(key, mats);
  }
  for (const m of mats) {
    if ((m as THREE.MeshStandardMaterial).emissiveMap) (m as THREE.MeshStandardMaterial).emissiveIntensity = 0.3 + glow * 1.7;
  }
  return mats;
};

const cream = new THREE.MeshStandardMaterial({ color: "#f1eadc", roughness: 0.5, metalness: 0.04 });
const terraFrame = new THREE.MeshStandardMaterial({ color: "#9a4a34", roughness: 0.6, metalness: 0.04 });
const roofTree = new THREE.MeshStandardMaterial({ color: "#4b8a45", roughness: 0.85 });
const roofTreeGeo = new THREE.IcosahedronGeometry(1, 1);
const creamDark = new THREE.MeshStandardMaterial({ color: "#d4cab8", roughness: 0.6 });
const stone = new THREE.MeshStandardMaterial({ color: "#b9ad98", roughness: 0.7 });
const gold = new THREE.MeshStandardMaterial({ color: "#3a2a10", emissive: new THREE.Color("#ffc062"), emissiveIntensity: 2.6 });
const ledWarm = new THREE.MeshBasicMaterial({ color: "#ffd9a0" });
const aviation = new THREE.MeshBasicMaterial({ color: "#ff3b2f" });
const podiumGlass = new THREE.MeshStandardMaterial({ color: "#2a2f38", emissive: new THREE.Color("#ffb066"), emissiveIntensity: 1.1, roughness: 0.2, metalness: 0.5 });
const glassRail = new THREE.MeshStandardMaterial({ color: "#a9c8dc", transparent: true, opacity: 0.4, roughness: 0.08, metalness: 0.4 });
const roofGarden = new THREE.MeshStandardMaterial({ color: "#3f6e44", roughness: 0.9 });
const mech = new THREE.MeshStandardMaterial({ color: "#9c958a", roughness: 0.7, metalness: 0.2 });

const TowerMesh: React.FC<{ tw: Tower; grow: number; glow: number; t: number }> = ({ tw, grow, glow, t }) => {
  const Hh = tw.f * FLOOR;
  const mats = towerMaterials(tw, glow);
  const inst = useMemo(() => {
    // ban công nhô trên hai mặt dài, mỗi tầng hai đoạn so le, kèm lan can kính và đèn hắt dưới sàn
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const n = (tw.f - 3) * 2 * 2;
    const slab = new THREE.InstancedMesh(geo, cream, n);
    const rail = new THREE.InstancedMesh(geo, glassRail, n);
    const lamp = new THREE.InstancedMesh(geo, ledWarm, n);
    const o = new THREE.Object3D();
    let i = 0;
    for (let f = 3; f < tw.f; f++) {
      for (const side of [-1, 1]) {
        for (const seg of [0, 1]) {
          const len = seg === 0 ? tw.w * 0.4 : tw.w * 0.28;
          const cx = seg === 0 ? -tw.w * 0.22 + (f % 2) * 1.4 : tw.w * 0.27 - (f % 2) * 0.8;
          o.position.set(cx, f * FLOOR + 0.12, side * (tw.d / 2 + 0.8));
          o.scale.set(len, 0.26, 1.6);
          o.updateMatrix();
          slab.setMatrixAt(i, o.matrix);
          o.position.set(cx, f * FLOOR + 0.72, side * (tw.d / 2 + 1.58));
          o.scale.set(len, 1.05, 0.06);
          o.updateMatrix();
          rail.setMatrixAt(i, o.matrix);
          o.position.set(cx, f * FLOOR - 0.04, side * (tw.d / 2 + 1.5));
          o.scale.set(len * 0.9, 0.08, 0.12);
          o.updateMatrix();
          lamp.setMatrixAt(i, o.matrix);
          i++;
        }
      }
    }
    return { slab, rail, lamp };
  }, [tw]);

  if (grow <= 0.002) return null;
  const top = Hh;
  const shaft = top - 10;
  const blink = Math.sin(t * 5 + tw.seed) > 0.2 ? 1 : 0;
  const fm = isTerra(tw) ? terraFrame : cream;
  // vườn trên mái: cây xanh dọc hai mép mái (như ảnh phối cảnh)
  const roofTrees = Array.from({ length: 9 }, (_, k) => {
    const r = seeded(tw.seed * 31 + k);
    return { x: (k / 8 - 0.5) * tw.w * 0.85, z: (k % 2 ? 1 : -1) * tw.d * 0.36, s: 1.6 + r * 1.4 };
  });
  return (
    <group position={[tw.x, 0, tw.z]} rotation={[0, -tw.a, 0]} scale={[1, grow, 1]}>
      {/* khối đế: chân đá + kính sáng đèn + mái sảnh + vườn mái */}
      <mesh position={[0, 0.6, 0]} material={stone}>
        <boxGeometry args={[tw.w + 12, 1.2, tw.d + 14]} />
      </mesh>
      <mesh position={[0, 5.4, 0]} material={podiumGlass}>
        <boxGeometry args={[tw.w + 10, 8.4, tw.d + 12]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={`can${s}`} position={[0, 4.4, s * (tw.d / 2 + 8.5)]} material={cream}>
          <boxGeometry args={[tw.w * 0.5, 0.5, 4]} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`canl${s}`} position={[0, 4.1, s * (tw.d / 2 + 8.5)]} material={ledWarm}>
          <boxGeometry args={[tw.w * 0.46, 0.12, 3.6]} />
        </mesh>
      ))}
      <mesh position={[0, 10, 0]} material={cream}>
        <boxGeometry args={[tw.w + 11, 1, tw.d + 13]} />
      </mesh>
      <mesh position={[0, 10.55, 0]} material={roofGarden}>
        <boxGeometry args={[tw.w + 9, 0.2, tw.d + 11]} />
      </mesh>
      {/* thân tháp */}
      <mesh position={[0, 10 + shaft / 2, 0]} material={mats}>
        <boxGeometry args={[tw.w, shaft, tw.d]} />
      </mesh>
      {/* cột góc nổi + dải LED vàng chạy dọc */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <group key={`${sx}${sz}`}>
            <mesh position={[sx * (tw.w / 2 + 0.3), 10 + shaft / 2, sz * (tw.d / 2 + 0.3)]} material={fm}>
              <boxGeometry args={[1.8, shaft, 1.8]} />
            </mesh>
            <mesh position={[sx * (tw.w / 2 + 1.25), 10 + shaft / 2, sz * (tw.d / 2 + 1.25)]} material={gold}>
              <boxGeometry args={[0.18, shaft, 0.18]} />
            </mesh>
          </group>
        )),
      )}
      {/* lá đứng tạo nhịp trên mặt dài */}
      {[-1, 1].flatMap((sz) =>
        [-0.5, 0.06].map((u) => (
          <mesh key={`fin${sz}${u}`} position={[u * tw.w, 10 + shaft / 2, sz * (tw.d / 2 + 1.2)]} material={fm}>
            <boxGeometry args={[0.9, shaft, 2.4]} />
          </mesh>
        )),
      )}
      {/* ban công + lan can + đèn hắt */}
      <primitive object={inst.slab} />
      <primitive object={inst.rail} />
      <primitive object={inst.lamp} />
      {/* vương miện: gờ mái, hai tầng lùi, khung mái, viền đèn, thiết bị mái, đèn báo không */}
      <mesh position={[0, top + 0.5, 0]} material={cream}>
        <boxGeometry args={[tw.w + 2, 1, tw.d + 2]} />
      </mesh>
      <mesh position={[0, top + 1.15, 0]} material={gold}>
        <boxGeometry args={[tw.w + 2.2, 0.3, tw.d + 2.2]} />
      </mesh>
      <mesh position={[0, top + 3.6, 0]} material={creamDark}>
        <boxGeometry args={[tw.w * 0.7, 6.4, tw.d * 0.78]} />
      </mesh>
      <mesh position={[0, top + 3.6, 0]} material={podiumGlass}>
        <boxGeometry args={[tw.w * 0.66, 4.2, tw.d * 0.8]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={`fx${s}`} position={[0, top + 8.6, s * (tw.d * 0.42)]} material={cream}>
          <boxGeometry args={[tw.w * 0.88, 1, 1]} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`fz${s}`} position={[s * tw.w * 0.44, top + 4.8, 0]} material={cream}>
          <boxGeometry args={[1, 8.6, tw.d * 0.86]} />
        </mesh>
      ))}
      <mesh position={[0, top + 9.2, 0]} material={gold}>
        <boxGeometry args={[tw.w * 0.88, 0.25, tw.d * 0.86]} />
      </mesh>
      <mesh position={[-tw.w * 0.16, top + 7.6, 0]} material={mech}>
        <boxGeometry args={[6, 2.4, 4]} />
      </mesh>
      <mesh position={[tw.w * 0.12, top + 7.4, tw.d * 0.1]} material={mech}>
        <cylinderGeometry args={[1.6, 1.6, 2, 12]} />
      </mesh>
      <mesh position={[tw.w * 0.3, top + 12, 0]} material={mech}>
        <cylinderGeometry args={[0.15, 0.15, 7, 6]} />
      </mesh>
      {roofTrees.map((rt, k) => (
        <mesh key={`rt${k}`} position={[rt.x, top + 1.2 + rt.s, rt.z]} scale={[rt.s, rt.s * 1.1, rt.s]} geometry={roofTreeGeo} material={roofTree} />
      ))}
      {blink ? (
        <mesh position={[tw.w * 0.3, top + 15.6, 0]} material={aviation}>
          <sphereGeometry args={[0.7, 8, 6]} />
        </mesh>
      ) : null}
    </group>
  );
};

/* ============================ ánh sáng (không đổ bóng) ============================ */

const Lights: React.FC<{ t: number }> = ({ t }) => {
  const warm = interpolate(t, [A("intro"), A("b1"), A("end")], [2.4, 1.8, 1.3], clamp);
  return (
    <>
      <hemisphereLight args={["#a9b8ff", "#2a2230", 0.9]} />
      <ambientLight intensity={0.28} color="#b8c4ff" />
      {/* nắng chiều ấm từ tây nam + viền lạnh từ đông bắc để khối nhà nổi hình */}
      <directionalLight color="#ffb978" intensity={warm} position={[SITE[0] - 1800, 900, SITE[1] + 600]} />
      <directionalLight color="#8fa8ff" intensity={0.9} position={[SITE[0] + 1500, 700, SITE[1] - 1200]} />
      {/* quầng sáng ấm phủ khu dự án */}
      <mesh position={[SITE[0], 1.2, SITE[1]]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={30}>
        <circleGeometry args={[900, 64]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          uniforms={{ uK: { value: interpolate(t, [RISE_AT(), RISE_AT() + 2], [0, 0.32], clamp) } }}
          vertexShader={"varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }"}
          fragmentShader={"varying vec2 vUv; uniform float uK; void main(){ float d = distance(vUv, vec2(0.5))*2.0; float a = pow(max(0.0,1.0-d),2.2)*uK; gl_FragColor = vec4(vec3(1.0,0.66,0.32)*a, a); }"}
        />
      </mesh>
    </>
  );
};

/* ============================ máy quay + toàn cảnh ============================ */

const CameraRig: React.FC<{ t: number }> = ({ t }) => {
  const cam = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  cameraAt(t, cam);
  return null;
};

const SceneFog: React.FC = () => {
  const scene = useThree((s) => s.scene);
  useMemo(() => {
    scene.fog = new THREE.Fog("#2b2c44", 9000, 30000);
  }, [scene]);
  return null;
};

export const World3D: React.FC<{ t: number }> = ({ t }) => {
  const cam = cameraAt(t);
  const h = cam.position.y;
  const halfW = Math.max(3.5, h * 0.0026);
  const rise0 = RISE_AT();
  const towers = S.towers;
  // tòa mọc lên lần lượt từ bắc xuống nam; tòa thấp mọc sau
  const order = [...towers].sort((a, b) => a.z - b.z);
  const growOf = (tw: Tower): number => {
    const i = order.indexOf(tw);
    const st = rise0 + i * 0.075 + (tw.f < 15 ? 0.4 : 0);
    return interpolate(t, [st, st + 1.5], [0, 1], { ...clamp, easing: (x) => 1 - Math.pow(1 - x, 3) });
  };
  const glow = interpolate(t, [rise0 + 1, A("s1"), A("b1"), A("end")], [0.25, 0.45, 0.7, 0.95], clamp);
  const flowsOpacity = interpolate(t, [0, 0.6, A("s1") - 0.5, A("s1") + 0.5, A("a1"), A("a2"), A("b1"), A("b1") + 0.8], [0, 1, 1, 0.45, 0.45, 1, 1, 0.6], clamp);
  const P = S.poi;
  return (
    <>
      <CameraRig t={t} />
      <SceneFog />
      <Lights t={t} />
      <Ground t={t} />
      <Flows t={t} halfW={halfW} opacity={flowsOpacity} />
      <Route t={t} pts={S.routes.center.p.slice().reverse()} from={A("hook") + 0.4} to={A("intro") - 0.2} out={A("intro", "thanh")} halfW={halfW * 1.6} />
      <Route t={t} pts={S.routes.vinwonders.p} from={A("a1") - 0.1} to={A("a1", "vinwonders") + 0.8} out={A("a2") - 0.2} halfW={halfW * 1.4} color="#7fe3ff" />
      <Route t={t} pts={S.routes.vincom.p} from={A("a2") - 0.2} to={A("a2", "vincom") + 0.6} out={A("b1")} halfW={halfW * 1.4} color="#f6c35b" />
      <Route t={t} pts={S.routes.airport.p} from={A("a2", "san") - 0.2} to={A("a2", "cat") + 1.0} out={A("b1")} halfW={halfW * 1.4} color="#ff9a5a" />
      <SitePlan show={interpolate(t, [rise0 - 1.6, rise0 - 0.4], [0, 1], clamp)} plant={interpolate(t, [rise0 - 0.6, rise0 + 0.8], [0, 1], { ...clamp, easing: (x) => 1 - Math.pow(1 - x, 3) })} glow={glow} />
      <SiteFlows t={t} opacity={interpolate(t, [rise0, rise0 + 1.5], [0, 1], clamp)} />
      {towers.map((tw) => (
        <TowerMesh key={tw.seed} tw={tw} grow={growOf(tw)} glow={glow} t={t} />
      ))}
      {/* điểm sáng đánh dấu */}
      {(["vinwonders", "marina", "vincom", "airport", "center"] as const).map((n) => (
        <mesh key={n} position={[P[n][0], 4, P[n][1]]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={46}>
          <circleGeometry args={[halfW * 3.2, 32]} />
          <meshBasicMaterial color="#ffd27a" transparent opacity={0.0} depthTest={false} />
        </mesh>
      ))}
    </>
  );
};
