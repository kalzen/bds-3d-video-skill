import { Audio } from "@remotion/media";
import { ThreeCanvas } from "@remotion/three";
import React from "react";
import { AbsoluteFill, staticFile } from "remotion";
import * as THREE from "three";
import { Sfx } from "../../audio-timeline";
import { useSeconds } from "./kit-lite";
import { Overlay } from "./Overlay";
import { A, cues, FOV, H, KEYS, W } from "./scene";
import { World3D } from "./World3D";

export { cues };

/**
 * DEMO video BĐS "MIK Vũ Yên" (9:16): ảnh vệ tinh Google Earth Studio làm mặt đất, luồng xe chạy theo đường OSM thật,
 * 32 tòa dựng 3D theo mặt bằng 1/500 (26 tòa 30 tầng, 6 tòa 8 tầng) ven sông Bạch Đằng, nhãn bám vị trí thật.
 */
export const ProjectVideo: React.FC = () => {
  const t = useSeconds();
  const provisional = (cues as { provisional?: boolean }).provisional;
  return (
    <AbsoluteFill style={{ background: "linear-gradient(180deg, #0b0d1c 0%, #1d1f3a 40%, #4a3550 62%, #c07a52 74%, #2b2c44 76%)" }}>
      {provisional ? null : <Audio src={staticFile(cues.voice)} />}
      <SfxTrack />
      <ThreeCanvas
        width={W}
        height={H}
        camera={{ fov: FOV, near: 5, far: 70000, position: [0, 5000, 0] }}
        gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05, preserveDrawingBuffer: true }}
        style={{ position: "absolute", inset: 0 }}
      >
        <World3D t={t} />
      </ThreeCanvas>
      <Overlay t={t} />
    </AbsoluteFill>
  );
};

const SfxTrack: React.FC = () => {
  const f = (s: number): number => Math.max(0, Math.round(s * 30));
  const moves = KEYS()
    .slice(1)
    .map((k) => k.at);
  const hits = [A("intro", "mik"), A("s1"), A("s1", "va"), A("s1", "khoang"), A("a1", "vinwonders"), A("a2", "vincom"), A("a2", "cat"), A("b1", "gia"), A("end")];
  return (
    <>
      {moves.map((s, k) => (
        <Sfx key={`w${k}`} name="whoosh" at={f(s - 0.9)} volume={0.1} />
      ))}
      {hits.map((s, k) => (
        <Sfx key={`p${k}`} name="pop" at={f(s)} volume={0.16} playbackRate={0.95 + (k % 3) * 0.06} />
      ))}
    </>
  );
};
