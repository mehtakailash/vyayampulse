import React, { useEffect, useState } from "react";
import { View } from "react-native";
import Svg, { Line, Circle, Rect, Path, Text as SvgText } from "react-native-svg";

const P = "#aaff00";
const D = "#252535";

function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }

function usePulse(speed = 1) {
  const [t, setT] = useState(0);
  useEffect(() => {
    let f = 0;
    const id = setInterval(() => { f += 0.035 * speed; setT((Math.sin(f) + 1) / 2); }, 33);
    return () => clearInterval(id);
  }, [speed]);
  return t;
}

type WH = { w: number; h: number };

// ── helpers ────────────────────────────────────────────────────────────────
const J = ({ x, y }: { x: number; y: number }) =>
  <Circle cx={x} cy={y} r={5} fill={P} />;

function DB({ x, y, a = 0, s = 11 }: { x: number; y: number; a?: number; s?: number }) {
  const r = (a * Math.PI) / 180;
  const dx = Math.cos(r) * s, dy = Math.sin(r) * s;
  return (
    <>
      <Line x1={x - dx} y1={y - dy} x2={x + dx} y2={y + dy} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Circle cx={x - dx} cy={y - dy} r={5} fill={P} />
      <Circle cx={x + dx} cy={y + dy} r={5} fill={P} />
    </>
  );
}

function HBar({ y, l = 52, r = 148 }: { y: number; l?: number; r?: number }) {
  return (
    <>
      <Line x1={l} y1={y} x2={r} y2={y} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Rect x={l - 5} y={y - 9} width={9} height={18} rx={2} fill={P} />
      <Rect x={r - 4} y={y - 9} width={9} height={18} rx={2} fill={P} />
    </>
  );
}

function StandLegs({ hipY = 145 }: { hipY?: number }) {
  const kY = hipY + 45, fY = hipY + 65;
  return (
    <>
      <Line x1={84} y1={hipY} x2={76} y2={kY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={76} y1={kY} x2={68} y2={fY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={116} y1={hipY} x2={124} y2={kY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={124} y1={kY} x2={132} y2={fY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={76} y={kY} /><J x={124} y={kY} />
    </>
  );
}

function StandBody({ hipY = 145 }: { hipY?: number }) {
  return (
    <>
      <Circle cx={100} cy={28} r={19} fill="none" stroke={P} strokeWidth={4} />
      <Line x1={100} y1={47} x2={100} y2={hipY} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <StandLegs hipY={hipY} />
    </>
  );
}

const GndLine = ({ y = 208 }: { y?: number }) =>
  <Line x1={25} y1={y} x2={175} y2={y} stroke={D} strokeWidth={2} />;

// ── 1. BENCH PRESS (elbows visible, bar up/down) ───────────────────────────
function BenchPressAnim({ w, h }: WH) {
  const t = usePulse(0.85);
  const barY = lerp(80, 48, t);
  const lEX = lerp(62, 78, t), lEY = lerp(97, 78, t);
  const rEX = lerp(138, 122, t), rEY = lerp(97, 78, t);
  return (
    <Svg viewBox="0 0 200 178" width={w} height={h}>
      <Rect x={10} y={127} width={168} height={11} rx={4} fill={D} />
      <Rect x={154} y={115} width={14} height={23} rx={3} fill="#1e1e2c" />
      <Line x1={82} y1={48} x2={82} y2={82} stroke={P} strokeWidth={1.5} strokeDasharray="3 4" opacity={0.4} />
      <Line x1={118} y1={48} x2={118} y2={82} stroke={P} strokeWidth={1.5} strokeDasharray="3 4" opacity={0.4} />
      <Circle cx={157} cy={116} r={15} fill="none" stroke={P} strokeWidth={4} />
      <Line x1={28} y1={118} x2={142} y2={118} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Line x1={28} y1={118} x2={12} y2={152} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={28} y1={118} x2={20} y2={158} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={82} y1={118} x2={lEX} y2={lEY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={lEX} y1={lEY} x2={82} y2={barY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={lEX} y={lEY} />
      <Line x1={118} y1={118} x2={rEX} y2={rEY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={rEX} y1={rEY} x2={118} y2={barY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={rEX} y={rEY} />
      <HBar y={barY} l={52} r={140} />
    </Svg>
  );
}

// ── 2. CHEST FLY (arms sweep arc — distinct from bench press) ─────────────
function ChestFlyAnim({ w, h }: WH) {
  const t = usePulse(0.85);
  const lEX = lerp(35, 68, t), lEY = lerp(90, 87, t);
  const lHX = lerp(14, 82, t), lHY = lerp(107, 108, t);
  const rEX = lerp(165, 132, t), rEY = lerp(90, 87, t);
  const rHX = lerp(186, 118, t), rHY = lerp(107, 108, t);
  return (
    <Svg viewBox="0 0 200 215" width={w} height={h}>
      <Path d="M 14,107 Q 28,62 82,108" stroke={P} strokeWidth={1.5} strokeDasharray="3 4" opacity={0.4} fill="none" />
      <Path d="M 186,107 Q 172,62 118,108" stroke={P} strokeWidth={1.5} strokeDasharray="3 4" opacity={0.4} fill="none" />
      <StandBody hipY={145} />
      <Line x1={74} y1={80} x2={lEX} y2={lEY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={lEX} y1={lEY} x2={lHX} y2={lHY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={lEX} y={lEY} />
      <DB x={lHX} y={lHY} />
      <Line x1={126} y1={80} x2={rEX} y2={rEY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={rEX} y1={rEY} x2={rHX} y2={rHY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={rEX} y={rEY} />
      <DB x={rHX} y={rHY} />
      <GndLine />
    </Svg>
  );
}

// ── 3. PUSH-UP (side view, body rises from ground) ────────────────────────
function PushUpAnim({ w, h }: WH) {
  const t = usePulse(0.8);
  const sY = lerp(172, 140, t);
  const hY = lerp(158, 145, t), hX = lerp(108, 112, t);
  const eY = lerp(170, 165, t), eX = lerp(36, 52, t);
  const headY = lerp(162, 128, t);
  return (
    <Svg viewBox="0 0 200 210" width={w} height={h}>
      <GndLine y={192} />
      <Circle cx={40} cy={headY - 5} r={16} fill="none" stroke={P} strokeWidth={4} />
      <Line x1={52} y1={sY} x2={hX} y2={hY} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Line x1={hX} y1={hY} x2={138} y2={185} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={138} y1={185} x2={158} y2={192} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={138} y={185} />
      <Line x1={52} y1={sY} x2={eX} y2={eY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={eX} y1={eY} x2={52} y2={192} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={eX} y={eY} />
      <Circle cx={52} cy={192} r={5} fill={P} />
    </Svg>
  );
}

// ── 4. BICEP CURL (forearm sweeps up, arc path) ────────────────────────────
function CurlAnim({ w, h }: WH) {
  const t = usePulse(0.9);
  const fA = lerp(160, 48, t);
  const rad = (fA * Math.PI) / 180;
  const eX = 128, eY = 108;
  const hX = eX + Math.sin(rad) * 52, hY = eY + Math.cos(rad) * 52;
  return (
    <Svg viewBox="0 0 200 215" width={w} height={h}>
      <Path d="M 128,160 Q 168,105 128,58" stroke={P} strokeWidth={1.5} strokeDasharray="3 4" opacity={0.4} fill="none" />
      <Circle cx={88} cy={28} r={19} fill="none" stroke={P} strokeWidth={4} />
      <Line x1={88} y1={47} x2={88} y2={148} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Line x1={88} y1={80} x2={62} y2={118} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={62} y1={118} x2={55} y2={158} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={62} y={118} />
      <DB x={55} y={158} />
      <Line x1={88} y1={80} x2={eX} y2={eY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={eX} y={eY} />
      <Line x1={eX} y1={eY} x2={hX} y2={hY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <DB x={hX} y={hY} />
      <Line x1={88} y1={148} x2={68} y2={190} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={88} y1={148} x2={108} y2={190} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={68} y1={190} x2={58} y2={210} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={108} y1={190} x2={118} y2={210} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={68} y={190} /><J x={108} y={190} />
      <GndLine />
    </Svg>
  );
}

// ── 5. TRICEP PUSHDOWN (elbow anchored, forearm pushes down) ──────────────
function TricepPushdownAnim({ w, h }: WH) {
  const t = usePulse(0.9);
  const fAngle = lerp(88, 170, t);
  const rad = ((fAngle - 90) * Math.PI) / 180;
  const eX = 122, eY = 108, fLen = 50;
  const hX = eX + Math.cos(rad) * fLen, hY = eY + Math.sin(rad) * fLen;
  return (
    <Svg viewBox="0 0 200 215" width={w} height={h}>
      <Line x1={eX} y1={0} x2={eX} y2={eY} stroke={D} strokeWidth={2} strokeDasharray="4 3" />
      <Path d={`M ${eX + fLen},${eY} Q ${eX + fLen + 15},${eY + 30} ${eX},${eY + fLen}`}
        stroke={P} strokeWidth={1.5} strokeDasharray="3 4" opacity={0.4} fill="none" />
      <Circle cx={88} cy={28} r={19} fill="none" stroke={P} strokeWidth={4} />
      <Line x1={88} y1={47} x2={88} y2={148} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Line x1={88} y1={80} x2={62} y2={118} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={62} y1={118} x2={55} y2={158} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={62} y={118} />
      <Line x1={88} y1={80} x2={eX} y2={eY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={eX} y={eY} />
      <Line x1={eX} y1={eY} x2={hX} y2={hY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <DB x={hX} y={hY} a={90} s={9} />
      <Line x1={88} y1={148} x2={68} y2={190} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={88} y1={148} x2={108} y2={190} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={68} y1={190} x2={58} y2={210} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={108} y1={190} x2={118} y2={210} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={68} y={190} /><J x={108} y={190} />
      <GndLine />
    </Svg>
  );
}

// ── 6. OVERHEAD PRESS (bar goes from shoulders to overhead) ───────────────
function OHPressAnim({ w, h }: WH) {
  const t = usePulse(0.85);
  const barY = lerp(76, 8, t);
  const lEX = lerp(62, 68, t), lEY = lerp(100, 50, t);
  const rEX = lerp(138, 132, t), rEY = lerp(100, 50, t);
  return (
    <Svg viewBox="0 0 200 215" width={w} height={h}>
      <Line x1={100} y1={8} x2={100} y2={76} stroke={P} strokeWidth={1.5} strokeDasharray="3 4" opacity={0.4} />
      <StandBody hipY={145} />
      <Line x1={74} y1={80} x2={lEX} y2={lEY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={lEX} y1={lEY} x2={64} y2={barY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={lEX} y={lEY} />
      <Line x1={126} y1={80} x2={rEX} y2={rEY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={rEX} y1={rEY} x2={136} y2={barY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={rEX} y={rEY} />
      <HBar y={barY} l={54} r={146} />
      <GndLine />
    </Svg>
  );
}

// ── 7. LATERAL RAISE (arms rise sideways — not overhead) ──────────────────
function LateralRaiseAnim({ w, h }: WH) {
  const t = usePulse(0.85);
  const lEX = lerp(66, 38, t), lEY = lerp(118, 80, t);
  const lHX = lerp(58, 14, t), lHY = lerp(155, 80, t);
  const rEX = lerp(134, 162, t), rEY = lerp(118, 80, t);
  const rHX = lerp(142, 186, t), rHY = lerp(155, 80, t);
  return (
    <Svg viewBox="0 0 200 215" width={w} height={h}>
      <Path d="M 58,155 Q 20,130 14,80" stroke={P} strokeWidth={1.5} strokeDasharray="3 4" opacity={0.4} fill="none" />
      <Path d="M 142,155 Q 180,130 186,80" stroke={P} strokeWidth={1.5} strokeDasharray="3 4" opacity={0.4} fill="none" />
      <StandBody hipY={145} />
      <Line x1={74} y1={80} x2={lEX} y2={lEY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={lEX} y1={lEY} x2={lHX} y2={lHY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={lEX} y={lEY} />
      <DB x={lHX} y={lHY} />
      <Line x1={126} y1={80} x2={rEX} y2={rEY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={rEX} y1={rEY} x2={rHX} y2={rHY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={rEX} y={rEY} />
      <DB x={rHX} y={rHY} />
      <GndLine />
    </Svg>
  );
}

// ── 8. PULL-UP (body rises to bar, elbows flare) ──────────────────────────
function PullUpAnim({ w, h }: WH) {
  const t = usePulse(0.75);
  const rise = lerp(0, 52, t);
  const lEX = lerp(76, 55, t), lEY = lerp(35, 18, t);
  const rEX = lerp(124, 145, t), rEY = lerp(35, 18, t);
  const shoulderLY = 55 - rise, shoulderRY = 55 - rise;
  const headCY = 73 - rise;
  const torsoY1 = 92 - rise, torsoY2 = 155 - rise;
  const hipY = 155 - rise;
  const kY = hipY + 42;
  return (
    <Svg viewBox="0 0 200 215" width={w} height={h}>
      <Line x1={55} y1={12} x2={145} y2={12} stroke={P} strokeWidth={6} strokeLinecap="round" />
      <Rect x={48} y={6} width={8} height={16} rx={2} fill={D} />
      <Rect x={144} y={6} width={8} height={16} rx={2} fill={D} />
      <Line x1={100} y1={40} x2={100} y2={65} stroke={P} strokeWidth={1.5} strokeDasharray="3 4" opacity={0.4} />
      <Circle cx={76} cy={12} r={5} fill={P} />
      <Circle cx={124} cy={12} r={5} fill={P} />
      <Line x1={76} y1={12} x2={lEX} y2={lEY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={lEX} y1={lEY} x2={78} y2={shoulderLY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={lEX} y={lEY} />
      <Line x1={124} y1={12} x2={rEX} y2={rEY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={rEX} y1={rEY} x2={122} y2={shoulderRY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={rEX} y={rEY} />
      <Circle cx={100} cy={headCY} r={19} fill="none" stroke={P} strokeWidth={4} />
      <Line x1={100} y1={torsoY1} x2={100} y2={torsoY2} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Line x1={84} y1={hipY} x2={78} y2={kY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={78} y1={kY} x2={72} y2={kY + 22} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={116} y1={hipY} x2={122} y2={kY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={122} y1={kY} x2={128} y2={kY + 22} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={78} y={kY} /><J x={122} y={kY} />
    </Svg>
  );
}

// ── 9. BENT-OVER ROW (horizontal pull, bent-over) ────────────────────────
function BentOverRowAnim({ w, h }: WH) {
  const t = usePulse(0.85);
  const hX = lerp(162, 112, t), hY = lerp(136, 120, t);
  const eX = lerp(142, 120, t), eY = lerp(110, 105, t);
  return (
    <Svg viewBox="0 0 200 210" width={w} height={h}>
      <Line x1={112} y1={120} x2={162} y2={136} stroke={P} strokeWidth={1.5} strokeDasharray="3 4" opacity={0.4} />
      <GndLine y={200} />
      <Circle cx={42} cy={58} r={18} fill="none" stroke={P} strokeWidth={4} />
      <Line x1={52} y1={66} x2={128} y2={125} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Line x1={75} y1={88} x2={60} y2={128} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={60} y={110} />
      <Line x1={128} y1={125} x2={112} y2={178} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={128} y1={125} x2={148} y2={172} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={112} y1={178} x2={108} y2={200} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={148} y1={172} x2={152} y2={200} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={112} y={178} /><J x={148} y={172} />
      <Line x1={110} y1={112} x2={eX} y2={eY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={eX} y={eY} />
      <Line x1={eX} y1={eY} x2={hX} y2={hY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <DB x={hX} y={hY} />
    </Svg>
  );
}

// ── 10. SQUAT (barbell on shoulders, knees bend) ──────────────────────────
function SquatAnim({ w, h }: WH) {
  const t = usePulse(0.75);
  const hCy = lerp(28, 65, t);
  const hipY = lerp(142, 178, t);
  const barY = lerp(68, 105, t);
  const sY = lerp(78, 115, t);
  const lKX = lerp(76, 56, t), rKX = lerp(124, 144, t);
  const fY = 210;
  return (
    <Svg viewBox="0 0 200 220" width={w} height={h}>
      <Line x1={100} y1={30} x2={100} y2={65} stroke={P} strokeWidth={1.5} strokeDasharray="3 4" opacity={0.4} />
      <HBar y={barY} l={58} r={142} />
      <Circle cx={100} cy={hCy} r={19} fill="none" stroke={P} strokeWidth={4} />
      <Line x1={100} y1={lerp(47, 84, t)} x2={100} y2={hipY} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Line x1={74} y1={sY} x2={60} y2={sY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={126} y1={sY} x2={140} y2={sY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={84} y1={hipY} x2={lKX} y2={186} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={lKX} y1={186} x2={70} y2={fY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={lKX} y={186} />
      <Line x1={116} y1={hipY} x2={rKX} y2={186} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={rKX} y1={186} x2={130} y2={fY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={rKX} y={186} />
      <GndLine y={fY} />
    </Svg>
  );
}

// ── 11. CRUNCH (side view, torso curls up) ─────────────────────────────────
function CrunchAnim({ w, h }: WH) {
  const t = usePulse(0.75);
  const angle = lerp(0, 36, t);
  const rad = (angle * Math.PI) / 180;
  const tLen = 82, hX = 100, hY = 148;
  const tTopX = hX - Math.cos(rad) * tLen, tTopY = hY - Math.sin(rad) * tLen;
  const hdX = tTopX - Math.cos(rad) * 20, hdY = tTopY - Math.sin(rad) * 20;
  return (
    <Svg viewBox="0 0 200 205" width={w} height={h}>
      <Rect x={12} y={148} width={176} height={8} rx={4} fill={D} />
      <Line x1={hX} y1={hY} x2={122} y2={115} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={122} y1={115} x2={115} y2={148} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={hX} y1={hY} x2={92} y2={115} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={92} y1={115} x2={84} y2={148} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={122} y={115} /><J x={92} y={115} />
      <Line x1={tTopX} y1={tTopY} x2={hX} y2={hY} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Circle cx={hdX} cy={hdY} r={17} fill="none" stroke={P} strokeWidth={4} />
      <Line x1={tTopX} y1={tTopY} x2={tTopX + 20} y2={tTopY - 14} stroke={P} strokeWidth={3.5} strokeLinecap="round" />
      <Line x1={tTopX} y1={tTopY} x2={tTopX - 20} y2={tTopY - 14} stroke={P} strokeWidth={3.5} strokeLinecap="round" />
    </Svg>
  );
}

// ── 12. PLANK (horizontal hold, subtle pulse) ──────────────────────────────
function PlankAnim({ w, h }: WH) {
  const t = usePulse(0.5);
  const pulse = lerp(0, 4, t);
  const sY = 145 - pulse;
  return (
    <Svg viewBox="0 0 200 210" width={w} height={h}>
      <GndLine y={192} />
      <Circle cx={158} cy={192} r={5} fill={P} />
      <Line x1={158} y1={192} x2={115} y2={180} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={115} y1={180} x2={58} y2={sY} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <J x={115} y={180} />
      <Line x1={58} y1={sY} x2={42} y2={192} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={58} y={sY} />
      <Circle cx={42} cy={192} r={5} fill={P} />
      <Circle cx={42} cy={sY - 18} r={17} fill="none" stroke={P} strokeWidth={4} />
      <SvgText x={100} y={57} textAnchor="middle" fill={P} fontSize={9} fontFamily="monospace" opacity={0.55} letterSpacing={2}>HOLD</SvgText>
    </Svg>
  );
}

// ── 13. DEADLIFT (hip hinge, bar from floor) ───────────────────────────────
function DeadliftAnim({ w, h }: WH) {
  const t = usePulse(0.75);
  const hCX = lerp(98, 80, t), hCY = lerp(28, 68, t);
  const tTopX = lerp(98, 80, t), tTopY = lerp(47, 86, t);
  const hipX = lerp(100, 96, t), hipY = lerp(145, 165, t);
  const barY = lerp(185, 162, t);
  const lHX = lerp(62, 72, t), lHY = lerp(145, barY, t);
  const rHX = lerp(138, 118, t), rHY = lerp(145, barY, t);
  return (
    <Svg viewBox="0 0 200 210" width={w} height={h}>
      <Line x1={100} y1={162} x2={100} y2={185} stroke={P} strokeWidth={1.5} strokeDasharray="3 4" opacity={0.4} />
      <GndLine y={200} />
      <Circle cx={hCX} cy={hCY} r={19} fill="none" stroke={P} strokeWidth={4} />
      <Line x1={tTopX} y1={tTopY} x2={hipX} y2={hipY} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Line x1={lerp(82, 84, t)} y1={lerp(80, 118, t)} x2={lHX} y2={lHY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={lerp(118, 108, t)} y1={lerp(80, 118, t)} x2={rHX} y2={rHY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={hipX} y1={hipY} x2={lerp(80, 85, t)} y2={190} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={hipX} y1={hipY} x2={lerp(120, 115, t)} y2={190} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={lerp(80, 85, t)} y={lerp(168, 175, t)} />
      <J x={lerp(120, 115, t)} y={lerp(168, 175, t)} />
      <HBar y={barY} l={58} r={142} />
    </Svg>
  );
}

// ── 14. RUNNING ───────────────────────────────────────────────────────────
function RunAnim({ w, h }: WH) {
  const t = usePulse(1.3);
  const PI = Math.PI;
  const lTA = lerp(-38, 28, t), rTA = lerp(28, -38, t);

  function legPts(thighAngle: number) {
    const tr = (thighAngle * PI) / 180;
    const shinAngle = thighAngle * 0.6 + (thighAngle > 0 ? -20 : 20);
    const sr = (shinAngle * PI) / 180;
    const hX = 100, hY = 142;
    const kX = hX + Math.sin(tr) * 50, kY = hY + Math.cos(tr) * 50;
    const fX = kX + Math.sin(sr) * 46, fY = kY + Math.cos(sr) * 46;
    return { kX, kY, fX, fY };
  }
  const lL = legPts(lTA), rL = legPts(rTA);
  const lAA = lerp(28, -28, t), rAA = lerp(-28, 28, t);
  const armLen = 40, sX = 100, sY = 82;
  function armPt(angle: number) {
    const rad = ((angle - 90) * PI) / 180;
    return { x: sX + Math.cos(rad) * armLen, y: sY + Math.sin(rad) * armLen };
  }
  const lH = armPt(lAA), rH = armPt(rAA);

  return (
    <Svg viewBox="0 0 200 215" width={w} height={h}>
      <Line x1={20} y1={200} x2={180} y2={200} stroke={D} strokeWidth={2} strokeDasharray="8 5" />
      <Circle cx={100} cy={28} r={19} fill="none" stroke={P} strokeWidth={4} />
      <Line x1={100} y1={47} x2={100} y2={142} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Line x1={100} y1={142} x2={lL.kX} y2={lL.kY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={lL.kX} y1={lL.kY} x2={lL.fX} y2={lL.fY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={lL.kX} y={lL.kY} />
      <Line x1={100} y1={142} x2={rL.kX} y2={rL.kY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={rL.kX} y1={rL.kY} x2={rL.fX} y2={rL.fY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={rL.kX} y={rL.kY} />
      <Line x1={sX} y1={sY} x2={lH.x} y2={lH.y} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={sX} y1={sY} x2={rH.x} y2={rH.y} stroke={P} strokeWidth={4} strokeLinecap="round" />
    </Svg>
  );
}

// ── 15. LUNGE (body drops, front knee bends) ──────────────────────────────
function LungeAnim({ w, h }: WH) {
  const t = usePulse(0.75);
  const bodyDrop = lerp(0, 30, t);
  const headY = 28 + bodyDrop;
  const hipY = 142 + bodyDrop;
  return (
    <Svg viewBox="0 0 200 220" width={w} height={h}>
      <GndLine y={210} />
      <Circle cx={100} cy={headY} r={19} fill="none" stroke={P} strokeWidth={4} />
      <Line x1={100} y1={headY + 19} x2={100} y2={hipY} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Line x1={74} y1={headY + 52} x2={60} y2={headY + 90} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={126} y1={headY + 52} x2={140} y2={headY + 90} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={84} y1={hipY} x2={lerp(72, 55, t)} y2={hipY + 38} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={lerp(72, 55, t)} y1={hipY + 38} x2={65} y2={210} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={lerp(72, 55, t)} y={hipY + 38} />
      <Line x1={116} y1={hipY} x2={lerp(128, 138, t)} y2={hipY + lerp(38, 30, t)} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={lerp(128, 138, t)} y1={hipY + lerp(38, 30, t)} x2={145} y2={210} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <J x={lerp(128, 138, t)} y={hipY + lerp(38, 30, t)} />
    </Svg>
  );
}

// ── mapping ────────────────────────────────────────────────────────────────
type AnimFn = React.ComponentType<WH>;

const ID_MAP: Record<string, AnimFn> = {
  "bench-press": BenchPressAnim,
  "incline-bench-press": BenchPressAnim,
  "decline-bench-press": BenchPressAnim,
  "close-grip-bench": BenchPressAnim,
  "dumbbell-fly": ChestFlyAnim,
  "cable-crossover": ChestFlyAnim,
  "push-up": PushUpAnim,
  "chest-dip": PushUpAnim,
  "tricep-dip": PushUpAnim,
  "barbell-curl": CurlAnim,
  "dumbbell-curl": CurlAnim,
  "hammer-curl": CurlAnim,
  "preacher-curl": CurlAnim,
  "concentration-curl": CurlAnim,
  "cable-curl": CurlAnim,
  "tricep-pushdown": TricepPushdownAnim,
  "skull-crusher": TricepPushdownAnim,
  "overhead-tricep-extension": TricepPushdownAnim,
  "overhead-press": OHPressAnim,
  "arnold-press": OHPressAnim,
  "lateral-raise": LateralRaiseAnim,
  "front-raise": LateralRaiseAnim,
  "reverse-fly": LateralRaiseAnim,
  "upright-row": LateralRaiseAnim,
  "pull-up": PullUpAnim,
  "chin-up": PullUpAnim,
  "lat-pulldown": PullUpAnim,
  "bent-over-row": BentOverRowAnim,
  "seated-cable-row": BentOverRowAnim,
  "t-bar-row": BentOverRowAnim,
  "deadlift": DeadliftAnim,
  "romanian-deadlift": DeadliftAnim,
  "squat": SquatAnim,
  "hack-squat": SquatAnim,
  "leg-press": SquatAnim,
  "lunges": LungeAnim,
  "leg-curl": CurlAnim,
  "leg-extension": TricepPushdownAnim,
  "calf-raise": LateralRaiseAnim,
  "plank": PlankAnim,
  "crunch": CrunchAnim,
  "russian-twist": CrunchAnim,
  "leg-raise": CrunchAnim,
  "ab-wheel": PlankAnim,
  "cable-crunch": CrunchAnim,
  "treadmill-run": RunAnim,
  "jump-rope": RunAnim,
  "cycling": RunAnim,
  "rowing-machine": BentOverRowAnim,
};

const CATEGORY_MAP: Record<string, AnimFn> = {
  chest: BenchPressAnim,
  triceps: TricepPushdownAnim,
  biceps: CurlAnim,
  forearms: CurlAnim,
  shoulders: OHPressAnim,
  back: BentOverRowAnim,
  legs: SquatAnim,
  glutes: SquatAnim,
  core: CrunchAnim,
  abs: CrunchAnim,
  running: RunAnim,
  cardio: RunAnim,
  flexibility: RunAnim,
  yoga: PlankAnim,
  fullbody: DeadliftAnim,
};

export default function ExerciseAnimation({
  exerciseId,
  category,
  width,
  height,
}: {
  exerciseId?: string | null;
  category?: string | null;
  width: number;
  height: number;
}) {
  const Anim =
    (exerciseId && ID_MAP[exerciseId]) ??
    CATEGORY_MAP[category?.toLowerCase() ?? ""] ??
    DeadliftAnim;
  return (
    <View style={{ width, height, backgroundColor: "#09090b", alignItems: "center", justifyContent: "center" }}>
      {React.createElement(Anim, { w: width, h: height })}
    </View>
  );
}
