import { loadFont as loadCormorant } from "@remotion/google-fonts/CormorantGaramond";
import { loadFont as loadMontserrat } from "@remotion/google-fonts/Montserrat";
import React, { useId } from "react";
import { AbsoluteFill, Img, interpolate, staticFile } from "remotion";
import { clamp, displayText, ramp } from "./kit-lite";
import { A, cues, project, S, SITE } from "./scene";

/* Bộ chữ: Cormorant Garamond (serif hiển thị, có nghiêng) + Montserrat (chữ in hoa giãn), đều có bộ dấu tiếng Việt. */
const { fontFamily: serif } = loadCormorant("normal", { weights: ["500", "600", "700"], subsets: ["latin", "vietnamese"] });
loadCormorant("italic", { weights: ["500", "600"], subsets: ["latin", "vietnamese"] });
const { fontFamily: sans } = loadMontserrat("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin", "vietnamese"] });

export const GOLD = "#e9c27a";
const GOLD_SOFT = "rgba(233,194,122,0.75)";
const GOLD_GRAD = "linear-gradient(100deg, #a9792c 0%, #e9c27a 26%, #fff1d2 44%, #dcae5c 62%, #9c6d26 100%)";
const INK = "0 2px 18px rgba(0,0,0,0.55)";
const NUM: React.CSSProperties = { fontVariantNumeric: "lining-nums", fontFeatureSettings: '"lnum" 1' };

/* ---------------- tiện ích ---------------- */

const fadeIO = (t: number, a: number, b: number, inDur = 0.5, outDur = 0.4): number =>
  Math.min(ramp(t, a, a + inDur, "out"), 1 - ramp(t, b, b + outDur, "linear"));

/** Chữ vàng óng, có vệt sáng quét ngang lặp lại. */
const GoldText: React.FC<{ t: number; at: number; size: number; children: React.ReactNode; style?: React.CSSProperties; italic?: boolean; weight?: number }> = ({
  t,
  at,
  size,
  children,
  style,
  italic,
  weight = 600,
}) => {
  const cyc = Math.max(0, t - at - 0.3) % 3.2;
  const sweep = interpolate(cyc, [0, 1.5], [-60, 160], clamp);
  const base: React.CSSProperties = { fontFamily: serif, fontSize: size, lineHeight: 0.92, fontWeight: weight, fontStyle: italic ? "italic" : "normal", letterSpacing: -size * 0.01, ...NUM };
  return (
    <span style={{ position: "relative", display: "inline-block", ...base, ...style }}>
      <span style={{ backgroundImage: GOLD_GRAD, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", filter: "drop-shadow(0 6px 22px rgba(0,0,0,0.55))" }}>{children}</span>
      <span
        aria-hidden
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: `linear-gradient(100deg, transparent ${sweep - 12}%, rgba(255,255,255,0.95) ${sweep}%, transparent ${sweep + 12}%)`,
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          color: "transparent",
        }}
      >
        {children}
      </span>
    </span>
  );
};

/** Hiện bằng mặt nạ: khối trồi lên từ dưới một vạch cắt. */
const Rise: React.FC<{ t: number; at: number; children: React.ReactNode; dur?: number; style?: React.CSSProperties }> = ({ t, at, children, dur = 0.8, style }) => {
  const k = ramp(t, at, at + dur, "out");
  return (
    <div style={{ overflow: "hidden", paddingBottom: "0.14em", marginBottom: "-0.14em", ...style }}>
      <div style={{ transform: `translateY(${(1 - k) * 110}%) rotate(${(1 - k) * 3}deg)`, transformOrigin: "0 100%", opacity: 0.15 + 0.85 * k }}>{children}</div>
    </div>
  );
};

/** Từng từ trồi lên lần lượt. */
const Words: React.FC<{ t: number; at: number; text: string; style: React.CSSProperties; step?: number; center?: boolean }> = ({ t, at, text, style, step = 0.07, center }) => (
  <div style={{ display: "flex", flexWrap: "wrap", justifyContent: center ? "center" : "flex-start", columnGap: "0.26em", ...style }}>
    {text.split(" ").map((w, i) => {
      const k = ramp(t, at + i * step, at + i * step + 0.6, "out");
      return (
        <span key={i} style={{ display: "inline-block", overflow: "hidden", paddingBottom: "0.12em", marginBottom: "-0.12em" }}>
          <span style={{ display: "inline-block", transform: `translateY(${(1 - k) * 105}%)`, opacity: k, filter: `blur(${(1 - k) * 4}px)` }}>{w}</span>
        </span>
      );
    })}
  </div>
);

/** Chữ in hoa: khoảng cách chữ co dần từ rộng về chuẩn, từng ký tự hiện mờ → rõ. */
const Caps: React.FC<{ t: number; at: number; text: string; size?: number; color?: string; spacing?: number; weight?: number; step?: number; center?: boolean }> = ({
  t,
  at,
  text,
  size = 24,
  color = GOLD,
  spacing = 0.42,
  weight = 600,
  step = 0.016,
  center,
}) => {
  const k = ramp(t, at, at + 1.2, "out");
  return (
    <div
      style={{
        fontFamily: sans,
        fontSize: size,
        fontWeight: weight,
        letterSpacing: `${spacing + (1 - k) * 0.5}em`,
        color,
        whiteSpace: "pre",
        lineHeight: 1.3,
        textAlign: center ? "center" : "left",
        textShadow: INK,
      }}
    >
      {Array.from(text.toUpperCase()).map((ch, i) => {
        const q = ramp(t, at + i * step, at + i * step + 0.45, "out");
        return (
          <span key={i} style={{ display: "inline-block", opacity: q, filter: `blur(${(1 - q) * 6}px)` }}>
            {ch}
          </span>
        );
      })}
    </div>
  );
};

/** Vạch mảnh vàng; `center` có thoi ở giữa. */
const Hair: React.FC<{ t: number; at: number; w: number; center?: boolean }> = ({ t, at, w, center }) => {
  const k = ramp(t, at, at + 0.9, "out");
  if (!center) return <div style={{ width: w * k, height: 1.5, background: `linear-gradient(90deg, ${GOLD}, transparent)` }} />;
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 14 }}>
      <div style={{ width: (w / 2) * k, height: 1.5, background: `linear-gradient(90deg, transparent, ${GOLD})` }} />
      <div style={{ width: 11, height: 11, transform: `rotate(${45 + (1 - k) * 180}deg) scale(${k})`, border: `1.5px solid ${GOLD}` }} />
      <div style={{ width: (w / 2) * k, height: 1.5, background: `linear-gradient(90deg, ${GOLD}, transparent)` }} />
    </div>
  );
};

/** Nhãn chương: "02 ── QUY MÔ". */
const Chapter: React.FC<{ t: number; at: number; n: string; label: string }> = ({ t, at, n, label }) => {
  const k = ramp(t, at, at + 0.7, "out");
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
      <span style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 600, fontSize: 46, color: GOLD, opacity: k, ...NUM }}>{n}</span>
      <div style={{ width: 70 * k, height: 1.5, background: GOLD }} />
      <Caps t={t} at={at + 0.15} text={label} size={21} color="rgba(255,255,255,0.9)" spacing={0.5} />
    </div>
  );
};

/**
 * Tấm kính tối làm nền chữ: mở ra từ trái sang, viền vàng tự vẽ quanh khung, có hạt sáng chạy dọc viền,
 * bốn góc trang trí kiểu khung tranh.
 */
const Panel: React.FC<{ t: number; at: number; children: React.ReactNode; style?: React.CSSProperties; pad?: string; radius?: number; dir?: "left" | "center" }> = ({
  t,
  at,
  children,
  style,
  pad = "40px 46px 44px",
  radius = 26,
  dir = "left",
}) => {
  const id = useId().replace(/:/g, "");
  const k = ramp(t, at, at + 0.85, "out");
  const b = ramp(t, at + 0.15, at + 1.5, "inOut");
  const glint = ((t - at) * 0.22) % 1;
  const clip = dir === "left" ? `inset(0 ${(1 - k) * 100}% 0 0 round ${radius}px)` : `inset(0 ${(1 - k) * 50}% 0 ${(1 - k) * 50}% round ${radius}px)`;
  const corner = (pos: React.CSSProperties, r: number) => (
    <div style={{ position: "absolute", width: 26, height: 26, ...pos, opacity: b, transform: `rotate(${r}deg)`, borderTop: `2px solid ${GOLD}`, borderLeft: `2px solid ${GOLD}` }} />
  );
  return (
    <div style={{ position: "relative", ...style }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: radius,
          clipPath: clip,
          background: "linear-gradient(155deg, rgba(18,22,44,0.82), rgba(8,10,24,0.66) 60%, rgba(30,22,16,0.6))",
          backdropFilter: "blur(16px) saturate(135%)",
          WebkitBackdropFilter: "blur(16px) saturate(135%)",
          boxShadow: "0 34px 90px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.14), inset 0 0 60px rgba(233,194,122,0.06)",
        }}
      />
      <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible" }}>
        <defs>
          <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f6dca0" />
            <stop offset="0.5" stopColor="#b8862f" />
            <stop offset="1" stopColor="#f2d08a" />
          </linearGradient>
        </defs>
        <rect x="0.75" y="0.75" width="99.8%" height="99.7%" rx={radius} fill="none" stroke={`url(#g${id})`} strokeWidth={1.5} pathLength={1} strokeDasharray="1" strokeDashoffset={1 - b} />
        <rect
          x="0.75"
          y="0.75"
          width="99.8%"
          height="99.7%"
          rx={radius}
          fill="none"
          stroke="#fff6dc"
          strokeWidth={2.5}
          pathLength={1}
          strokeDasharray="0.06 0.94"
          strokeDashoffset={-glint}
          opacity={b * 0.9}
          style={{ filter: "drop-shadow(0 0 6px #ffd98a)" }}
        />
      </svg>
      {corner({ left: -9, top: -9 }, 0)}
      {corner({ right: -9, top: -9 }, 90)}
      {corner({ right: -9, bottom: -9 }, 180)}
      {corner({ left: -9, bottom: -9 }, 270)}
      <div style={{ position: "relative", padding: pad }}>{children}</div>
    </div>
  );
};

/** Số chương rất lớn viền vàng, trôi nhẹ sau tấm kính. */
const GhostNumber: React.FC<{ t: number; at: number; out: number; n: string; top: number; right?: number }> = ({ t, at, out, n, top, right = 40 }) => {
  const op = fadeIO(t, at, out, 0.8, 0.5);
  if (op <= 0) return null;
  const drift = (t - at) * 14;
  return (
    <div
      style={{
        position: "absolute",
        top: top - drift * 0.4,
        right: right + drift,
        fontFamily: serif,
        fontWeight: 500,
        fontStyle: "italic",
        fontSize: 460,
        lineHeight: 1,
        color: "transparent",
        WebkitTextStroke: "1.5px rgba(233,194,122,0.45)",
        opacity: op * 0.8,
        ...NUM,
      }}
    >
      {n}
    </div>
  );
};

/* ---------------- nhãn bám theo vị trí 3D (kiểu bản đồ vị trí chính thức) ---------------- */

const Marker: React.FC<{ t: number; at: number; out: number; p: [number, number]; y?: number; title: string; sub?: string; tone?: string; stem?: number }> = ({
  t,
  at,
  out,
  p,
  y = 0,
  title,
  sub,
  tone = GOLD,
  stem = 140,
}) => {
  const op = fadeIO(t, at, out, 0.45, 0.35);
  if (op <= 0) return null;
  const pr = project(t, p[0], y, p[1]);
  if (!pr.on) return null;
  const k = ramp(t, at, at + 0.5, "out");
  const k2 = ramp(t, at + 0.35, at + 0.9, "out");
  const ring = ((t - at) % 1.8) / 1.8;
  const right = pr.sx < 540; // thẻ nằm về phía có nhiều chỗ hơn
  const cardW = Math.max(title.length * 26, (sub?.length ?? 0) * 13) + 70;
  const arm = Math.min(90, Math.max(30, right ? 1080 - 50 - pr.sx - cardW : pr.sx - 50 - cardW));
  const st = Math.max(40, Math.min(stem, pr.sy - 170));
  return (
    <div style={{ position: "absolute", left: pr.sx, top: pr.sy, opacity: op }}>
      {[0, 0.5].map((d) => {
        const r = (ring + d) % 1;
        return <div key={d} style={{ position: "absolute", left: -70 * r, top: -26 * r, width: 140 * r, height: 52 * r, borderRadius: "50%", border: `2px solid ${tone}`, opacity: (1 - r) * 0.9 }} />;
      })}
      <div style={{ position: "absolute", left: -8, top: -8, width: 16, height: 16, borderRadius: 8, background: tone, boxShadow: `0 0 0 5px ${tone}44, 0 0 26px ${tone}` }} />
      <div style={{ position: "absolute", left: -3, top: -3, width: 6, height: 6, borderRadius: 3, background: "#fff" }} />
      {/* chân gấp khúc: lên rồi ngang */}
      <div style={{ position: "absolute", left: -0.75, top: -st * k, width: 1.5, height: st * k, background: `linear-gradient(${tone}, ${tone}88)` }} />
      <div style={{ position: "absolute", top: -st - 0.75, left: right ? 0 : -arm * k2, width: arm * k2, height: 1.5, background: tone }} />
      <div
        style={{
          position: "absolute",
          top: -st,
          left: right ? arm : -arm,
          transform: `translate(${right ? 0 : -100}%, -50%) translateX(${(1 - k2) * (right ? -20 : 20)}px)`,
          opacity: k2,
          whiteSpace: "nowrap",
        }}
      >
        <Panel t={t} at={at + 0.3} pad="14px 30px 16px" radius={18} dir={right ? "left" : "center"}>
          {sub ? <Caps t={t} at={at + 0.5} text={sub} size={17} color={tone} spacing={0.24} step={0.01} /> : null}
          <Rise t={t} at={at + 0.45} dur={0.6}>
            <div style={{ fontFamily: serif, fontWeight: 600, fontSize: 48, color: "#fff", lineHeight: 1.05, letterSpacing: "0.02em" }}>{title}</div>
          </Rise>
        </Panel>
      </div>
    </div>
  );
};

/* ---------------- các khối chữ theo câu ---------------- */

const kmText = (n: number): string => `${n.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} km`;

const HookTitle: React.FC<{ t: number }> = ({ t }) => {
  const op = fadeIO(t, 0.1, A("intro") - 0.6);
  if (op <= 0) return null;
  const k = ramp(t, 0.6, A("hook", "so") + 0.2);
  const v = Math.round(S.routes.center.km * 10 * k) / 10;
  return (
    <div style={{ position: "absolute", top: 170, left: 64, opacity: op }}>
      <Panel t={t} at={0.1}>
        <Chapter t={t} at={0.3} n="01" label="Vị trí" />
        <div style={{ height: 24 }} />
        <Words t={t} at={0.5} text="Từ trung tâm Hải Phòng" style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 500, fontSize: 62, color: "#fff", lineHeight: 1.05 }} />
        <Words t={t} at={0.8} text="tới đảo Vũ Yên" style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 500, fontSize: 62, color: "rgba(255,255,255,0.78)", lineHeight: 1.05 }} />
        <div style={{ height: 10 }} />
        <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
          <GoldText t={t} at={0.9} size={230} weight={500} style={{ filter: `blur(${(1 - ramp(t, 0.6, 1.2)) * 8}px)` }}>
            {v.toLocaleString("vi-VN", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
          </GoldText>
          <GoldText t={t} at={1.0} size={92} italic weight={500}>
            km
          </GoldText>
        </div>
        <div style={{ height: 16 }} />
        <Hair t={t} at={1.1} w={420} />
        <div style={{ height: 14 }} />
        <Caps t={t} at={1.2} text="đường bộ · khoảng" size={21} color="rgba(255,255,255,0.78)" />
      </Panel>
    </div>
  );
};

const ProjectTitle: React.FC<{ t: number }> = ({ t }) => {
  const at = A("intro", "mik") - 0.15;
  const op = fadeIO(t, at, A("s1") - 0.3, 0.6, 0.5);
  if (op <= 0) return null;
  return (
    <div style={{ position: "absolute", top: 160, left: 70, right: 70, opacity: op, textAlign: "center" }}>
      <Panel t={t} at={at - 0.1} dir="center" pad="40px 30px 44px">
        <Caps t={t} at={at} text="Ven sông Bạch Đằng · Hải Phòng" size={20} color="rgba(255,255,255,0.86)" spacing={0.42} step={0.01} center />
        <div style={{ height: 26 }} />
        <Caps t={t} at={at + 0.15} text="MIK" size={42} color={GOLD} spacing={0.7} weight={500} step={0.08} center />
        <Rise t={t} at={at + 0.25} dur={1}>
          <GoldText t={t} at={at + 0.4} size={206} weight={500}>
            Vũ Yên
          </GoldText>
        </Rise>
        <div style={{ height: 22 }} />
        <Hair t={t} at={at + 0.5} w={520} center />
        <div style={{ height: 22 }} />
        <Words t={t} at={at + 0.7} center text="Thành phố căn hộ cao tầng" style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 500, fontSize: 56, color: "#fff" }} />
        <div style={{ height: 14 }} />
        <Caps t={t} at={at + 1.0} text="Quy mô 47,3 ha" size={21} color={GOLD} spacing={0.42} center />
      </Panel>
    </div>
  );
};

const StatRow: React.FC<{ t: number; at: number; big: string; cap: string; note: string; last?: boolean; small?: boolean }> = ({ t, at, big, cap, note, last, small }) => {
  const k = ramp(t, at, at + 0.6, "out");
  return (
    <div style={{ opacity: 0.25 + 0.75 * k }}>
      <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
        <Rise t={t} at={at} dur={0.7} style={{ flexShrink: 0, width: 430, textAlign: "right" }}>
          <GoldText t={t} at={at} size={small ? 118 : 164} weight={500}>
            {big}
          </GoldText>
        </Rise>
        <div style={{ flexShrink: 0, transform: `translateX(${(1 - k) * 30}px)`, opacity: k }}>
          <Caps t={t} at={at + 0.1} text={cap} size={22} color="rgba(255,255,255,0.92)" spacing={0.36} />
          <div style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 500, fontSize: 50, color: GOLD, lineHeight: 1.1, ...NUM }}>{note}</div>
        </div>
      </div>
      {last ? null : (
        <div style={{ margin: "18px 0 20px" }}>
          <Hair t={t} at={at + 0.3} w={820} />
        </div>
      )}
    </div>
  );
};

const Stats: React.FC<{ t: number }> = ({ t }) => {
  const at = A("s1");
  const op = fadeIO(t, at - 0.2, A("green") - 0.3, 0.5, 0.4);
  if (op <= 0) return null;
  const kc = A("s1", "khoang");
  const n = Math.round(15000 * ramp(t, kc, kc + 1.3)).toLocaleString("vi-VN");
  return (
    <div style={{ position: "absolute", top: 160, left: 64, right: 64, opacity: op }}>
      <Panel t={t} at={at - 0.25} pad="34px 40px 36px">
        <Chapter t={t} at={at - 0.1} n="02" label="Quy mô" />
        <div style={{ height: 16 }} />
        <StatRow t={t} at={at + 0.1} big="26" cap="tòa tháp" note="30 tầng" />
        <StatRow t={t} at={A("s1", "va")} big="06" cap="tòa thấp tầng" note="8 tầng" />
        <StatRow t={t} at={kc} big={n} cap="căn hộ" note="khoảng" last small />
      </Panel>
    </div>
  );
};

/** Đề mục chương cho đoạn tiện ích và kết nối, có thể kèm nội dung phụ. */
const Heading: React.FC<{ t: number; at: number; out: number; n: string; label: string; l1: string; l2: string; children?: React.ReactNode }> = ({
  t,
  at,
  out,
  n,
  label,
  l1,
  l2,
  children,
}) => {
  const op = fadeIO(t, at, out, 0.5, 0.4);
  if (op <= 0) return null;
  return (
    <div style={{ position: "absolute", top: 170, left: 64, right: children ? 64 : undefined, opacity: op }}>
      <Panel t={t} at={at - 0.1}>
        <Chapter t={t} at={at} n={n} label={label} />
        <div style={{ height: 20 }} />
        <Words t={t} at={at + 0.2} text={l1} style={{ fontFamily: serif, fontWeight: 500, fontSize: 86, color: "#fff", lineHeight: 1 }} />
        <Rise t={t} at={at + 0.45}>
          <GoldText t={t} at={at + 0.6} size={86} italic weight={500}>
            {l2}
          </GoldText>
        </Rise>
        {children}
      </Panel>
    </div>
  );
};

/** Bảng khoảng cách có dấu chấm dẫn (nằm trong tấm kính chương 04). */
const Distances: React.FC<{ t: number }> = ({ t }) => {
  const rows = [
    { at: A("a2", "vincom"), name: "Vincom Mega Mall", km: S.routes.vincom.km },
    { at: A("a2", "cat"), name: "Sân bay Cát Bi", km: S.routes.airport.km },
  ];
  return (
    <div style={{ marginTop: 26 }}>
      {rows.map((r) => {
        const k = ramp(t, r.at, r.at + 0.6, "out");
        return (
          <div key={r.name} style={{ display: "flex", alignItems: "baseline", gap: 16, marginTop: 10, opacity: k, transform: `translateY(${(1 - k) * 16}px)` }}>
            <span style={{ flexShrink: 0, fontFamily: sans, fontWeight: 600, fontSize: 29, color: "#fff" }}>{r.name}</span>
            <span style={{ flex: 1, borderBottom: `2px dotted ${GOLD_SOFT}`, transform: `translateY(-8px) scaleX(${k})`, transformOrigin: "0 50%" }} />
            <GoldText t={t} at={r.at} size={70} weight={600} style={{ flexShrink: 0 }}>
              {kmText(Math.round(r.km))}
            </GoldText>
          </div>
        );
      })}
    </div>
  );
};

/* ---------------- thẻ ảnh tiện ích + danh sách tích vàng ---------------- */

const AM = "videos/__SLUG__/ref/dl/am/";
type Item = { at: number; title: string; sub?: string; img?: string; pos?: string; crop?: number };

/** Dấu tích vàng vẽ dần. */
const Tick: React.FC<{ k: number; size?: number }> = ({ k, size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 34 34" style={{ flexShrink: 0 }}>
    <circle cx="17" cy="17" r="15.5" fill={k > 0.01 ? "rgba(233,194,122,0.16)" : "none"} stroke={GOLD} strokeWidth={1.5} pathLength={1} strokeDasharray="1" strokeDashoffset={1 - Math.min(1, k * 1.6)} />
    <path d="M10 17.5 L15 22.5 L24.5 12.5" fill="none" stroke={GOLD} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - Math.max(0, k * 1.6 - 0.6)} />
  </svg>
);

/** Một dòng danh sách: tích vàng + tên; dòng đang được đọc sáng vàng. */
const CheckRow: React.FC<{ t: number; at: number; text: string; active: boolean; size?: number }> = ({ t, at, text, active, size = 33 }) => {
  const k = ramp(t, at - 0.1, at + 0.5, "out");
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, opacity: 0.35 + 0.65 * k }}>
      <Tick k={k} />
      <span style={{ fontFamily: sans, fontWeight: active ? 700 : 500, fontSize: size, color: active ? GOLD : "#fff", whiteSpace: "nowrap", ...NUM }}>{text}</span>
    </div>
  );
};

/** Thẻ ảnh lớn đổi theo lời đọc: ảnh mới trượt vào từ phải, ảnh cũ thu nhỏ mờ đi; có số thứ tự + tên + thanh tiến trình. */
const PhotoDeck: React.FC<{ t: number; items: Item[]; out: number; top: number; w?: number; h?: number }> = ({ t, items, out, top, w = 920, h = 520 }) => {
  const shown = items.filter((x) => x.img);
  const op = fadeIO(t, shown[0].at - 0.2, out, 0.5, 0.4);
  if (op <= 0) return null;
  let cur = 0;
  shown.forEach((x, i) => {
    if (t >= x.at - 0.15) cur = i;
  });
  return (
    <div style={{ position: "absolute", top, left: (1080 - w) / 2, width: w, height: h, opacity: op }}>
      {shown.map((x, i) => {
        if (i < cur - 1 || i > cur) return null;
        const k = ramp(t, x.at - 0.15, x.at + 0.55, "out");
        const leaving = i < cur ? ramp(t, shown[cur].at - 0.15, shown[cur].at + 0.5, "out") : 0;
        const zoom = 1.04 + (t - x.at) * 0.025;
        return (
          <div
            key={x.title}
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: 22,
              overflow: "hidden",
              border: `1.5px solid ${GOLD_SOFT}`,
              boxShadow: "0 40px 90px rgba(0,0,0,0.6)",
              transform: `translateX(${(1 - k) * 110}%) rotate(${(1 - k) * 4}deg) scale(${1 - leaving * 0.12})`,
              opacity: 1 - leaving,
              filter: `blur(${leaving * 6}px)`,
            }}
          >
            <Img src={staticFile(AM + x.img)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: x.pos ?? "50% 50%", transform: `scale(${zoom * (x.crop ?? 1)})`, transformOrigin: x.pos ?? "50% 50%" }} />
            <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 210, background: "linear-gradient(rgba(6,7,16,0), rgba(6,7,16,0.88))" }} />
            <div style={{ position: "absolute", left: 34, right: 34, bottom: 26, display: "flex", alignItems: "flex-end", gap: 22 }}>
              <span style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 600, fontSize: 84, lineHeight: 0.9, color: GOLD, ...NUM }}>{String(items.indexOf(x) + 1).padStart(2, "0")}</span>
              <div>
                {x.sub ? <Caps t={t} at={x.at} text={x.sub} size={18} color={GOLD} spacing={0.3} step={0.01} /> : null}
                <Rise t={t} at={x.at + 0.05} dur={0.6}>
                  <div style={{ fontFamily: serif, fontWeight: 600, fontSize: 60, color: "#fff", lineHeight: 1 }}>{x.title}</div>
                </Rise>
              </div>
            </div>
          </div>
        );
      })}
      {/* thanh tiến trình */}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: -30, display: "flex", gap: 10, justifyContent: "center" }}>
        {shown.map((x, i) => (
          <div key={x.title} style={{ width: i === cur ? 46 : 14, height: 6, borderRadius: 3, background: i <= cur ? GOLD : "rgba(255,255,255,0.35)" }} />
        ))}
      </div>
    </div>
  );
};

/** Chương 03: sống xanh trong nội khu. */
const GreenLife: React.FC<{ t: number }> = ({ t }) => {
  const at = A("green");
  const out = A("river") - 0.3;
  const op = fadeIO(t, at - 0.2, out, 0.5, 0.4);
  if (op <= 0) return null;
  const rows = [
    { at: A("green", "ho"), text: "Hồ bơi nội khu", img: "pool-c.jpg" },
    { at: A("green", "gym"), text: "Phòng gym", img: "gym.jpg" },
    { at: A("green", "san"), text: "Sân chơi trẻ em", img: "kids.jpg" },
  ];
  let act = -1;
  rows.forEach((r, i) => {
    if (t >= r.at - 0.1) act = i;
  });
  const ha = Math.round(196 * ramp(t, at + 0.2, at + 1.6)) / 10;
  return (
    <>
      <div style={{ position: "absolute", top: 160, left: 64, right: 64, opacity: op }}>
        <Panel t={t} at={at - 0.25} pad="32px 40px 34px">
          <Chapter t={t} at={at - 0.1} n="03" label="Sống xanh" />
          <div style={{ display: "flex", alignItems: "center", gap: 30, marginTop: 14 }}>
            <div style={{ flexShrink: 0 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
                <GoldText t={t} at={at} size={150} weight={500}>
                  {ha.toLocaleString("vi-VN", { minimumFractionDigits: 1 })}
                </GoldText>
                <GoldText t={t} at={at} size={64} italic weight={500}>
                  ha
                </GoldText>
              </div>
              <Caps t={t} at={at + 0.4} text="công viên & cây xanh" size={19} color="rgba(255,255,255,0.88)" spacing={0.3} />
            </div>
            <div style={{ width: 1.5, alignSelf: "stretch", background: `linear-gradient(transparent, ${GOLD}, transparent)` }} />
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {rows.map((r, i) => (
                <CheckRow key={r.text} t={t} at={r.at} text={r.text} active={i === act} size={31} />
              ))}
            </div>
          </div>
        </Panel>
      </div>
      <PhotoDeck t={t} items={rows.map((r) => ({ at: r.at, title: r.text, img: r.img, sub: "Ngay dưới chân nhà" }))} out={out} top={830} w={860} h={480} />
    </>
  );
};

/** Chương 04: ven sông. */
const RiverSide: React.FC<{ t: number }> = ({ t }) => {
  const at = A("river");
  const out = A("a1") - 0.3;
  const op = fadeIO(t, at - 0.2, out, 0.5, 0.4);
  if (op <= 0) return null;
  return (
    <div style={{ position: "absolute", top: 160, left: 64, opacity: op }}>
      <Panel t={t} at={at - 0.25}>
        <Chapter t={t} at={at - 0.1} n="04" label="Ven sông" />
        <div style={{ height: 14 }} />
        <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
          <span style={{ fontFamily: serif, fontWeight: 500, fontSize: 64, color: "#fff" }}>hơn</span>
          <GoldText t={t} at={at + 0.1} size={170} weight={500}>
            1
          </GoldText>
          <GoldText t={t} at={at + 0.1} size={80} italic weight={500}>
            km
          </GoldText>
        </div>
        <Caps t={t} at={at + 0.3} text="đường dạo · chạy bộ ven sông" size={20} color="rgba(255,255,255,0.88)" spacing={0.3} />
        <div style={{ height: 22 }} />
        <Hair t={t} at={at + 0.5} w={560} />
        <div style={{ height: 18 }} />
        <Words t={t} at={A("river", "bach") - 0.4} text="View thẳng sông Bạch Đằng" style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 500, fontSize: 58, color: GOLD }} />
      </Panel>
    </div>
  );
};

/** Chương 05: chuỗi tiện ích quanh dự án, đọc tới đâu tích tới đó, ảnh đổi theo. */
const Amenities: React.FC<{ t: number }> = ({ t }) => {
  const at = A("a1");
  const out = A("a2") - 0.3;
  const op = fadeIO(t, at - 0.2, out, 0.5, 0.4);
  if (op <= 0) return null;
  const items: Item[] = [
    { at: A("a1", "vinwonders"), title: "VinWonders", sub: "Royal Park & Safari", img: "vinwonders.jpg", pos: "50% 100%", crop: 1.5 },
    { at: A("a1", "thuyen"), title: "Bến du thuyền", sub: "Marina", img: "marina.jpg" },
    { at: A("a1", "ngua"), title: "Học viện cưỡi ngựa", sub: "Hoàng Gia", img: "horse.jpg" },
    { at: A("a1b", "golf"), title: "Sân golf 36 hố", sub: "160 ha", img: "golf.jpg", pos: "50% 100%", crop: 1.55 },
    { at: A("a1b", "pho"), title: "Phố đi bộ ẩm thực", sub: "Ven sông", img: "walkst.jpg" },
    { at: A("a1b", "royal"), title: "Royal Palace", sub: "Hội nghị · tiệc cưới" },
    { at: A("edu", "vinschool"), title: "Vinschool", sub: "Trường liên cấp", img: "vinschool.jpg" },
    { at: A("edu", "vinmec"), title: "Vinmec", sub: "Phòng khám", img: "vinmec.jpg" },
  ];
  let act = -1;
  items.forEach((x, i) => {
    if (t >= x.at - 0.1) act = i;
  });
  return (
    <>
      <div style={{ position: "absolute", top: 160, left: 64, right: 64, opacity: op }}>
        <Panel t={t} at={at - 0.25} pad="30px 40px 32px">
          <Chapter t={t} at={at - 0.1} n="05" label="Tiện ích quanh dự án" />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px 24px", marginTop: 20 }}>
            {items.map((x, i) => (
              <CheckRow key={x.title} t={t} at={x.at} text={x.title} active={i === act} size={27} />
            ))}
          </div>
        </Panel>
      </div>
      <PhotoDeck t={t} items={items} out={out} top={690} w={920} h={540} />
    </>
  );
};

/** Ảnh phối cảnh chính thức (nguồn MIK Group) + lưới loại căn có diện tích + giá. */
const Render: React.FC<{ t: number }> = ({ t }) => {
  const at = A("b1") - 0.2;
  const out = A("why") - 0.3;
  const op = fadeIO(t, at, out, 0.6, 0.5);
  if (op <= 0) return null;
  const zoom = interpolate(t, [at, out + 0.5], [1.06, 1.2], clamp);
  const pan = interpolate(t, [at, out + 0.5], [-30, 30], clamp);
  const sweep = interpolate(t, [at + 0.4, at + 2.2], [-40, 140], clamp);
  const kImg = ramp(t, at, at + 0.9, "out");
  const g = A("b1", "gia");
  const units = [
    { at: A("b1", "studio"), n: "Studio", a: "30–33 m²" },
    { at: A("b1", "mot"), n: "1 PN+", a: "46–48 m²" },
    { at: A("b1", "mot") + 0.25, n: "2 PN", a: "58–60 m²" },
    { at: A("b1", "mot") + 0.5, n: "2 PN+", a: "71–72 m²" },
    { at: A("b1", "mot") + 0.75, n: "3 PN góc", a: "84–85 m²" },
    { at: A("b1", "duplex"), n: "Duplex", a: "120–130 m²" },
    { at: A("b1", "penthouse"), n: "Penthouse", a: "150–170 m²" },
  ];
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 160, opacity: op }}>
      <div style={{ paddingLeft: 80 }}>
        <Chapter t={t} at={at} n="07" label="Sản phẩm" />
      </div>
      <div style={{ position: "relative", margin: "26px auto 0", width: 860, height: 440 }}>
        <div style={{ position: "absolute", inset: -12, border: `1px solid ${GOLD_SOFT}`, borderRadius: 6, opacity: kImg }} />
        <div style={{ position: "absolute", inset: 0, overflow: "hidden", borderRadius: 4, clipPath: `inset(0 ${(1 - kImg) * 100}% 0 0)`, boxShadow: "0 40px 100px rgba(0,0,0,0.6)" }}>
          <Img src={staticFile("videos/__SLUG__/ref/dl/img-4278.jpeg")} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${zoom}) translateX(${pan}px)` }} />
          <div style={{ position: "absolute", inset: 0, background: `linear-gradient(100deg, transparent ${sweep - 12}%, rgba(255,240,200,0.3) ${sweep}%, transparent ${sweep + 12}%)` }} />
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 80, background: "linear-gradient(rgba(0,0,0,0), rgba(0,0,0,0.6))" }} />
          <div style={{ position: "absolute", left: 20, bottom: 14, fontFamily: sans, fontWeight: 500, fontSize: 15, letterSpacing: "0.2em", color: "rgba(255,255,255,0.85)" }}>PHỐI CẢNH IMPERIA ROYAL ISLAND · NGUỒN: MIK GROUP</div>
        </div>
      </div>
      <div style={{ margin: "36px 64px 0" }}>
        <Panel t={t} at={A("b1", "studio") - 0.3} dir="center" pad="24px 30px 26px">
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px 30px" }}>
            {units.map((u) => {
              const k = ramp(t, u.at - 0.05, u.at + 0.45, "out");
              return (
                <div key={u.n} style={{ display: "flex", alignItems: "baseline", gap: 12, opacity: 0.2 + 0.8 * k, transform: `translateY(${(1 - k) * 14}px)` }}>
                  <span style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 600, fontSize: 44, color: "#fff", whiteSpace: "nowrap", ...NUM }}>{u.n}</span>
                  <span style={{ flex: 1, borderBottom: `1.5px dotted ${GOLD_SOFT}`, transform: "translateY(-6px)" }} />
                  <span style={{ fontFamily: sans, fontWeight: 600, fontSize: 24, color: GOLD, whiteSpace: "nowrap", ...NUM }}>{u.a}</span>
                </div>
              );
            })}
          </div>
          <div style={{ marginTop: 10, fontFamily: sans, fontWeight: 500, fontSize: 15, letterSpacing: "0.12em", color: "rgba(255,255,255,0.55)", textAlign: "right" }}>DIỆN TÍCH DỰ KIẾN</div>
        </Panel>
      </div>
      {t >= g - 0.35 ? (
        <div style={{ margin: "30px 230px 0" }}>
          <Panel t={t} at={g - 0.35} dir="center" pad="18px 20px 16px">
            <div style={{ textAlign: "center" }}>
              <Caps t={t} at={g - 0.1} text="Giá tham khảo từ" size={19} color="rgba(255,255,255,0.86)" center />
              <Rise t={t} at={g} dur={0.8}>
                <GoldText t={t} at={g} size={130} weight={500}>
                  3 tỷ
                </GoldText>
              </Rise>
            </div>
          </Panel>
        </div>
      ) : null}
    </div>
  );
};

/** Chương 08: vì sao nên chọn — các điểm mạnh tích lần lượt. */
const Why: React.FC<{ t: number }> = ({ t }) => {
  const at = A("why") - 0.1;
  const out = A("end") - 0.3;
  const op = fadeIO(t, at - 0.2, out, 0.5, 0.4);
  if (op <= 0) return null;
  const pts = [
    "Cao tầng đầu tiên trên đảo Vũ Yên",
    "47,3 ha · gần 20 ha cây xanh",
    "Ven sông Bạch Đằng, đường dạo > 1 km",
    "Sát VinWonders, Marina, golf 36 hố",
    "Studio đến Penthouse · từ 3 tỷ",
    "Chủ đầu tư MIK Group",
  ];
  const dur = A("end") - 0.6 - at;
  let act = -1;
  pts.forEach((_, i) => {
    if (t >= at + 0.3 + (i * dur) / pts.length - 0.1) act = i;
  });
  return (
    <div style={{ position: "absolute", top: 170, left: 64, right: 64, opacity: op }}>
      <Panel t={t} at={at - 0.2} pad="36px 42px 40px">
        <Chapter t={t} at={at} n="08" label="Vì sao nên chọn" />
        <div style={{ height: 16 }} />
        <Words t={t} at={at + 0.15} text="Sáu điểm mạnh" style={{ fontFamily: serif, fontWeight: 500, fontSize: 80, color: "#fff", lineHeight: 1 }} />
        <Rise t={t} at={at + 0.35}>
          <GoldText t={t} at={at + 0.5} size={80} italic weight={500}>
            khó tìm ở nơi khác
          </GoldText>
        </Rise>
        <div style={{ height: 22 }} />
        <Hair t={t} at={at + 0.4} w={760} />
        <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 24 }}>
          {pts.map((p, i) => (
            <CheckRow key={p} t={t} at={at + 0.3 + (i * dur) / pts.length} text={p} active={i === act} size={32} />
          ))}
        </div>
      </Panel>
    </div>
  );
};

const Cta: React.FC<{ t: number }> = ({ t }) => {
  const at = A("end");
  const k = ramp(t, at, at + 0.7, "out");
  if (k <= 0) return null;
  const pulse = 1 + 0.025 * Math.sin((t - at) * 6);
  const shine = interpolate(((t - at - 1) % 2.4 + 2.4) % 2.4, [0, 1], [-30, 130], clamp);
  return (
    <div style={{ position: "absolute", left: 70, right: 70, top: 180, opacity: k, textAlign: "center" }}>
      <Panel t={t} at={at - 0.1} dir="center" pad="44px 30px 50px">
        <Caps t={t} at={at} text="MIK" size={42} color={GOLD} spacing={0.7} weight={500} step={0.08} center />
        <Rise t={t} at={at + 0.1} dur={0.9}>
          <GoldText t={t} at={at + 0.2} size={200} weight={500}>
            Vũ Yên
          </GoldText>
        </Rise>
        <div style={{ height: 20 }} />
        <Hair t={t} at={at + 0.3} w={520} center />
        <div style={{ height: 24 }} />
        <Words t={t} at={at + 0.4} center text="Nhận bảng giá & mặt bằng chi tiết" style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 500, fontSize: 56, color: "#fff", lineHeight: 1.1 }} />
        <div style={{ height: 40 }} />
        <div
          style={{
            position: "relative",
            overflow: "hidden",
            display: "inline-flex",
            alignItems: "center",
            padding: "30px 74px",
            borderRadius: 999,
            backgroundImage: GOLD_GRAD,
            boxShadow: "0 20px 60px rgba(233,194,122,0.4), inset 0 2px 0 rgba(255,255,255,0.5)",
            fontFamily: sans,
            fontWeight: 700,
            fontSize: 34,
            letterSpacing: "0.28em",
            color: "#1d1506",
            transform: `scale(${pulse * (0.9 + 0.1 * ramp(t, at + 0.5, at + 1, "back"))})`,
            opacity: ramp(t, at + 0.5, at + 0.9),
          }}
        >
          NHẮN ZALO NGAY
          <div style={{ position: "absolute", inset: 0, background: `linear-gradient(100deg, transparent ${shine - 10}%, rgba(255,255,255,0.75) ${shine}%, transparent ${shine + 10}%)` }} />
        </div>
      </Panel>
    </div>
  );
};

/* ---------------- phụ đề trên nền kính ---------------- */

const Subtitles: React.FC<{ t: number }> = ({ t }) => {
  const line = cues.lines.find((l) => t >= l.start - 0.05 && t <= l.end + 0.3);
  if (!line) return null;
  const sw = displayText(line.text).split(/\s+/).filter(Boolean);
  const n = line.words.length;
  const words = sw.map((w, k) => {
    const a = line.words[Math.min(n - 1, Math.floor((k * n) / sw.length))];
    return { w, start: a.start };
  });
  const maxWords = 6;
  let i = words.findIndex((w, j) => t < (words[j + 1]?.start ?? line.end + 0.3));
  if (i < 0) i = words.length - 1;
  const s0 = Math.floor(i / maxWords) * maxWords;
  const chunk = words.slice(s0, s0 + maxWords);
  const kin = ramp(t, chunk[0].start - 0.1, chunk[0].start + 0.2, "out");
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 1490, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          maxWidth: 940,
          padding: "14px 30px 16px",
          borderRadius: 22,
          background: "rgba(8,10,22,0.58)",
          backdropFilter: "blur(10px)",
          WebkitBackdropFilter: "blur(10px)",
          border: "1px solid rgba(233,194,122,0.28)",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "0 14px",
          opacity: kin,
          transform: `translateY(${(1 - kin) * 14}px)`,
        }}
      >
        {chunk.map((w, j) => {
          const on = s0 + j === i;
          const seen = t >= w.start;
          const k = ramp(t, w.start - 0.05, w.start + 0.18, "out");
          return (
            <span key={s0 + j} style={{ position: "relative", fontFamily: sans, fontWeight: 600, fontSize: 48, lineHeight: 1.3, color: on ? GOLD : "#fff", opacity: seen ? 1 : 0.4, transform: `translateY(${(1 - k) * 8}px)` }}>
              {w.w}
              {on ? <span style={{ position: "absolute", left: 0, right: 0, bottom: 2, height: 3, borderRadius: 2, background: GOLD, transform: `scaleX(${k})`, transformOrigin: "0 50%" }} /> : null}
            </span>
          );
        })}
      </div>
    </div>
  );
};

/* ---------------- hiệu ứng ống kính ---------------- */

const Grain: React.FC<{ t: number }> = ({ t }) => {
  const f = Math.floor(t * 24) % 8;
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, opacity: 0.07, mixBlendMode: "overlay" }}>
      <filter id="mik-grain">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={f} stitchTiles="stitch" />
      </filter>
      <rect width="100%" height="100%" filter="url(#mik-grain)" />
    </svg>
  );
};

/** Ánh loé + hạt sáng bay lên ở mỗi lần chuyển chương. */
const Flares: React.FC<{ t: number }> = ({ t }) => {
  const marks = [A("intro", "thanh") + 0.9, A("s1"), A("green"), A("river"), A("a1"), A("a2"), A("b1"), A("why"), A("end")];
  return (
    <>
      {marks.map((m, i) => {
        const k = interpolate(t, [m - 0.25, m, m + 0.9], [0, 1, 0], clamp);
        if (k <= 0) return null;
        return (
          <div key={i} style={{ position: "absolute", inset: 0, opacity: k * 0.85 }}>
            <div style={{ position: "absolute", inset: 0, background: "radial-gradient(50% 22% at 80% 10%, rgba(255,200,130,0.35), transparent 70%)" }} />
            <div style={{ position: "absolute", left: -200, right: -200, top: 150, height: 2, background: "linear-gradient(90deg, transparent, rgba(255,220,160,0.75), transparent)", filter: "blur(1px)" }} />
          </div>
        );
      })}
      {/* hạt bụi vàng lơ lửng */}
      {Array.from({ length: 26 }, (_, j) => {
        const sx = ((j * 0.6180339) % 1) * 1080;
        const sp = 18 + (j % 5) * 9;
        const sy = 1920 - (((t * sp + j * 197) % 2100) + 0);
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (1.3 + (j % 4) * 0.4) + j));
        return <div key={j} style={{ position: "absolute", left: sx + Math.sin(t * 0.7 + j) * 30, top: sy, width: 4 + (j % 3) * 2, height: 4 + (j % 3) * 2, borderRadius: 9, background: "#ffe1a0", opacity: 0.35 * tw, filter: "blur(1px)", boxShadow: "0 0 12px #ffcf7a" }} />;
      })}
    </>
  );
};

export const Overlay: React.FC<{ t: number }> = ({ t }) => {
  const P = S.poi;
  const r = S.routes;
  return (
    <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
      {/* chỉnh màu + vignette */}
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(120% 75% at 50% 45%, transparent 55%, rgba(5,6,14,0.7) 100%)" }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 260, background: "linear-gradient(rgba(8,9,20,0.7), rgba(8,9,20,0))" }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 560, background: "linear-gradient(rgba(8,9,20,0), rgba(8,9,20,0.8))" }} />

      <GhostNumber t={t} at={0.2} out={A("intro") - 0.6} n="01" top={980} />
      <GhostNumber t={t} at={A("s1") - 0.2} out={A("green") - 0.3} n="02" top={1000} />
      <GhostNumber t={t} at={A("river") - 0.1} out={A("a1") - 0.3} n="04" top={980} />
      <GhostNumber t={t} at={A("a2") - 0.1} out={A("b1") - 0.3} n="06" top={1000} />

      {/* nhãn 3D */}
      <Marker t={t} at={A("hook") + 0.4} out={A("intro") - 0.8} p={P.center} title="Nhà hát Lớn" sub="Trung tâm Hải Phòng" />
      <Marker t={t} at={A("intro") - 1.0} out={A("intro", "mik") - 0.3} p={SITE} title="Đảo Vũ Yên" sub={`~${kmText(r.center.km)} đường bộ`} />
      <Marker t={t} at={A("a2", "vincom")} out={A("b1") - 0.3} p={P.vincom} title="Vincom Mega Mall" sub="Trung tâm thương mại" />
      <Marker t={t} at={A("a2", "cat")} out={A("b1") - 0.3} p={P.airport} title="Sân bay Cát Bi" sub="Quốc tế" tone="#ffb27a" />

      <HookTitle t={t} />
      <ProjectTitle t={t} />
      <Stats t={t} />
      <GreenLife t={t} />
      <RiverSide t={t} />
      <Amenities t={t} />
      <Heading t={t} at={A("a2") - 0.1} out={A("b1") - 0.3} n="06" label="Kết nối" l1="Gần mọi điểm" l2="của thành phố">
        <Distances t={t} />
      </Heading>
      <Render t={t} />
      <Why t={t} />
      <Cta t={t} />
      <Flares t={t} />
      <Subtitles t={t} />
      <Grain t={t} />

      {/* ghi nguồn: luôn hiện */}
      <div style={{ position: "absolute", top: 70, right: 60, fontFamily: sans, fontWeight: 600, fontSize: 18, letterSpacing: "0.3em", color: "rgba(255,255,255,0.75)" }}>GOOGLE EARTH</div>
      <div style={{ position: "absolute", top: 64, left: 60, padding: "6px 14px", border: `1px solid ${GOLD_SOFT}`, fontFamily: sans, fontWeight: 600, fontSize: 18, letterSpacing: "0.34em", color: GOLD }}>
        VIDEO DEMO
      </div>
      <div style={{ position: "absolute", left: 60, right: 60, bottom: 46, textAlign: "center", fontFamily: sans, fontWeight: 500, fontSize: 19, lineHeight: 1.55, letterSpacing: "0.02em", color: "rgba(255,255,255,0.58)" }}>
        Ảnh vệ tinh: Google Earth · Đường: © OpenStreetMap · Ranh: bản đồ vị trí MIK
        <br />
        Khối 3D mô phỏng, không phải thiết kế chi tiết · Giá tham khảo
      </div>
    </AbsoluteFill>
  );
};
