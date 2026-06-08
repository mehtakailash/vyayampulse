import React, { useEffect, useState } from "react";
import { View } from "react-native";
import Svg, { Line, Circle, Rect } from "react-native-svg";

const P = "#aaff00";
const D = "#1e1e2e";

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function usePulse(speed = 1) {
  const [t, setT] = useState(0);
  useEffect(() => {
    let f = 0;
    const id = setInterval(() => {
      f += 0.035 * speed;
      setT((Math.sin(f) + 1) / 2);
    }, 33);
    return () => clearInterval(id);
  }, [speed]);
  return t;
}

function ChestAnim({ width, height }: { width: number; height: number }) {
  const t = usePulse(0.85);
  const barY = lerp(80, 50, t);
  return (
    <Svg viewBox="0 0 200 178" width={width} height={height}>
      <Rect x={12} y={128} width={166} height={10} rx={3} fill={D} />
      <Circle cx={160} cy={117} r={15} fill="none" stroke={P} strokeWidth={4} />
      <Line x1={30} y1={118} x2={145} y2={118} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Line x1={30} y1={118} x2={12} y2={152} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={30} y1={118} x2={20} y2={158} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={80} y1={118} x2={80} y2={barY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={108} y1={118} x2={108} y2={barY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={52} y1={barY} x2={136} y2={barY} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Rect x={47} y={barY - 8} width={8} height={16} rx={2} fill={P} />
      <Rect x={133} y={barY - 8} width={8} height={16} rx={2} fill={P} />
    </Svg>
  );
}

function SquatAnim({ width, height }: { width: number; height: number }) {
  const t = usePulse(0.75);
  const hCy = lerp(28, 66, t);
  const hipY = lerp(142, 180, t);
  const barY = lerp(68, 106, t);
  const shoulderY = lerp(78, 116, t);
  const lKneeX = lerp(76, 57, t);
  const rKneeX = lerp(124, 143, t);
  const footY = 212;
  return (
    <Svg viewBox="0 0 200 220" width={width} height={height}>
      <Line x1={57} y1={barY} x2={143} y2={barY} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Rect x={52} y={barY - 7} width={8} height={14} rx={2} fill={P} />
      <Rect x={139} y={barY - 7} width={8} height={14} rx={2} fill={P} />
      <Circle cx={100} cy={hCy} r={19} fill="none" stroke={P} strokeWidth={4} />
      <Line x1={100} y1={lerp(47, 85, t)} x2={100} y2={hipY} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Line x1={74} y1={shoulderY} x2={59} y2={shoulderY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={126} y1={shoulderY} x2={141} y2={shoulderY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={84} y1={hipY} x2={lKneeX} y2={186} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={lKneeX} y1={186} x2={70} y2={footY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={116} y1={hipY} x2={rKneeX} y2={186} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={rKneeX} y1={186} x2={130} y2={footY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={40} y1={footY} x2={160} y2={footY} stroke={D} strokeWidth={2} />
    </Svg>
  );
}

function OHPressAnim({ width, height }: { width: number; height: number }) {
  const t = usePulse(0.85);
  const barY = lerp(76, 10, t);
  const lHandX = lerp(60, 68, t);
  const rHandX = lerp(140, 132, t);
  return (
    <Svg viewBox="0 0 200 215" width={width} height={height}>
      <Circle cx={100} cy={28} r={19} fill="none" stroke={P} strokeWidth={4} />
      <Line x1={100} y1={47} x2={100} y2={148} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Line x1={100} y1={148} x2={78} y2={190} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={100} y1={148} x2={122} y2={190} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={78} y1={190} x2={68} y2={210} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={122} y1={190} x2={132} y2={210} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={45} y1={210} x2={155} y2={210} stroke={D} strokeWidth={2} />
      <Line x1={74} y1={80} x2={lHandX} y2={barY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={126} y1={80} x2={rHandX} y2={barY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={50} y1={barY} x2={150} y2={barY} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Rect x={44} y={barY - 7} width={8} height={14} rx={2} fill={P} />
      <Rect x={147} y={barY - 7} width={8} height={14} rx={2} fill={P} />
    </Svg>
  );
}

function CurlAnim({ width, height }: { width: number; height: number }) {
  const t = usePulse(0.9);
  const forearmAngle = lerp(160, 48, t);
  const rad = (forearmAngle * Math.PI) / 180;
  const elbowX = 130, elbowY = 110;
  const forearmLen = 52;
  const handX = elbowX + Math.sin(rad) * forearmLen;
  const handY = elbowY + Math.cos(rad) * forearmLen;
  return (
    <Svg viewBox="0 0 200 215" width={width} height={height}>
      <Circle cx={88} cy={28} r={19} fill="none" stroke={P} strokeWidth={4} />
      <Line x1={88} y1={47} x2={88} y2={148} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Line x1={88} y1={148} x2={68} y2={190} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={88} y1={148} x2={108} y2={190} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={68} y1={190} x2={58} y2={210} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={108} y1={190} x2={118} y2={210} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={88} y1={80} x2={62} y2={120} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={62} y1={120} x2={55} y2={158} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={88} y1={80} x2={elbowX} y2={elbowY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={elbowX} y1={elbowY} x2={handX} y2={handY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={handX - 13} y1={handY} x2={handX + 13} y2={handY} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Circle cx={handX - 13} cy={handY} r={4.5} fill={P} />
      <Circle cx={handX + 13} cy={handY} r={4.5} fill={P} />
      <Line x1={28} y1={210} x2={168} y2={210} stroke={D} strokeWidth={2} />
    </Svg>
  );
}

function RowAnim({ width, height }: { width: number; height: number }) {
  const t = usePulse(0.85);
  const handX = lerp(162, 112, t);
  const handY = lerp(136, 122, t);
  const elbowX = lerp(142, 122, t);
  const elbowY = lerp(110, 106, t);
  return (
    <Svg viewBox="0 0 200 210" width={width} height={height}>
      <Line x1={10} y1={200} x2={190} y2={200} stroke={D} strokeWidth={2} />
      <Circle cx={42} cy={58} r={18} fill="none" stroke={P} strokeWidth={4} />
      <Line x1={52} y1={66} x2={128} y2={125} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Line x1={75} y1={88} x2={62} y2={132} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={128} y1={125} x2={112} y2={178} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={128} y1={125} x2={148} y2={172} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={112} y1={178} x2={108} y2={200} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={148} y1={172} x2={152} y2={200} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={110} y1={112} x2={elbowX} y2={elbowY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={elbowX} y1={elbowY} x2={handX} y2={handY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={handX - 12} y1={handY} x2={handX + 12} y2={handY} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Circle cx={handX - 12} cy={handY} r={5} fill={P} />
      <Circle cx={handX + 12} cy={handY} r={5} fill={P} />
    </Svg>
  );
}

function CoreAnim({ width, height }: { width: number; height: number }) {
  const t = usePulse(0.75);
  const angle = lerp(0, 36, t);
  const rad = (angle * Math.PI) / 180;
  const torsoLen = 82;
  const hipX = 100, hipY = 148;
  const torsoTopX = hipX - Math.cos(rad) * torsoLen;
  const torsoTopY = hipY - Math.sin(rad) * torsoLen;
  const neckLen = 20;
  const headCX = torsoTopX - Math.cos(rad) * neckLen;
  const headCY = torsoTopY - Math.sin(rad) * neckLen;
  return (
    <Svg viewBox="0 0 200 205" width={width} height={height}>
      <Rect x={12} y={148} width={176} height={8} rx={4} fill={D} />
      <Line x1={hipX} y1={hipY} x2={122} y2={115} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={122} y1={115} x2={115} y2={148} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={hipX} y1={hipY} x2={92} y2={115} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={92} y1={115} x2={84} y2={148} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={torsoTopX} y1={torsoTopY} x2={hipX} y2={hipY} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Circle cx={headCX} cy={headCY} r={17} fill="none" stroke={P} strokeWidth={4} />
      <Line x1={torsoTopX} y1={torsoTopY} x2={torsoTopX + 20} y2={torsoTopY - 14} stroke={P} strokeWidth={3.5} strokeLinecap="round" />
      <Line x1={torsoTopX} y1={torsoTopY} x2={torsoTopX - 20} y2={torsoTopY - 14} stroke={P} strokeWidth={3.5} strokeLinecap="round" />
    </Svg>
  );
}

function RunAnim({ width, height }: { width: number; height: number }) {
  const t = usePulse(1.3);
  const PI = Math.PI;
  const lThighA = lerp(-38, 28, t);
  const rThighA = lerp(28, -38, t);

  function legPts(thighAngle: number) {
    const tRad = (thighAngle * PI) / 180;
    const shinAngle = thighAngle * 0.6 + (thighAngle > 0 ? -20 : 20);
    const sRad = (shinAngle * PI) / 180;
    const thighLen = 50, shinLen = 46;
    const hipX = 100, hipY = 142;
    const kX = hipX + Math.sin(tRad) * thighLen;
    const kY = hipY + Math.cos(tRad) * thighLen;
    const fX = kX + Math.sin(sRad) * shinLen;
    const fY = kY + Math.cos(sRad) * shinLen;
    return { kX, kY, fX, fY };
  }

  const lL = legPts(lThighA);
  const rL = legPts(rThighA);

  const lArmA = lerp(28, -28, t);
  const rArmA = lerp(-28, 28, t);
  const armLen = 42;
  const sX = 100, sY = 82;

  function armPt(angle: number) {
    const rad = ((angle - 90) * PI) / 180;
    return { x: sX + Math.cos(rad) * armLen, y: sY + Math.sin(rad) * armLen };
  }

  const lH = armPt(lArmA);
  const rH = armPt(rArmA);

  return (
    <Svg viewBox="0 0 200 215" width={width} height={height}>
      <Line x1={20} y1={200} x2={180} y2={200} stroke={D} strokeWidth={2} strokeDasharray="8 5" />
      <Circle cx={100} cy={28} r={19} fill="none" stroke={P} strokeWidth={4} />
      <Line x1={100} y1={47} x2={100} y2={142} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Line x1={100} y1={142} x2={lL.kX} y2={lL.kY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={lL.kX} y1={lL.kY} x2={lL.fX} y2={lL.fY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={100} y1={142} x2={rL.kX} y2={rL.kY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={rL.kX} y1={rL.kY} x2={rL.fX} y2={rL.fY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={sX} y1={sY} x2={lH.x} y2={lH.y} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={sX} y1={sY} x2={rH.x} y2={rH.y} stroke={P} strokeWidth={4} strokeLinecap="round" />
    </Svg>
  );
}

function DeadliftAnim({ width, height }: { width: number; height: number }) {
  const t = usePulse(0.75);
  const headCX = lerp(100, 80, t);
  const headCY = lerp(28, 68, t);
  const torsoTopX = lerp(100, 80, t);
  const torsoTopY = lerp(47, 86, t);
  const hipX = lerp(100, 95, t);
  const hipY = lerp(145, 165, t);
  const barY = lerp(185, 162, t);
  const handLX = lerp(62, 72, t);
  const handLY = lerp(145, barY, t);
  const handRX = lerp(138, 118, t);
  const handRY = lerp(145, barY, t);
  return (
    <Svg viewBox="0 0 200 210" width={width} height={height}>
      <Line x1={20} y1={200} x2={180} y2={200} stroke={D} strokeWidth={2} />
      <Circle cx={headCX} cy={headCY} r={19} fill="none" stroke={P} strokeWidth={4} />
      <Line x1={torsoTopX} y1={torsoTopY} x2={hipX} y2={hipY} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Line x1={lerp(82, 84, t)} y1={lerp(80, 118, t)} x2={handLX} y2={handLY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={lerp(118, 106, t)} y1={lerp(80, 118, t)} x2={handRX} y2={handRY} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={hipX} y1={hipY} x2={lerp(80, 85, t)} y2={190} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={hipX} y1={hipY} x2={lerp(120, 115, t)} y2={190} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={lerp(80, 85, t)} y1={190} x2={lerp(75, 82, t)} y2={200} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={lerp(120, 115, t)} y1={190} x2={lerp(125, 118, t)} y2={200} stroke={P} strokeWidth={4} strokeLinecap="round" />
      <Line x1={58} y1={barY} x2={142} y2={barY} stroke={P} strokeWidth={5} strokeLinecap="round" />
      <Rect x={51} y={barY - 8} width={10} height={16} rx={2} fill={P} />
      <Rect x={138} y={barY - 8} width={10} height={16} rx={2} fill={P} />
    </Svg>
  );
}

type AnimFn = React.FC<{ width: number; height: number }>;

const ANIM_MAP: Record<string, AnimFn> = {
  chest: ChestAnim,
  triceps: ChestAnim,
  legs: SquatAnim,
  glutes: SquatAnim,
  shoulders: OHPressAnim,
  biceps: CurlAnim,
  forearms: CurlAnim,
  back: RowAnim,
  core: CoreAnim,
  abs: CoreAnim,
  running: RunAnim,
  cardio: RunAnim,
  flexibility: RunAnim,
  yoga: RunAnim,
  fullbody: DeadliftAnim,
};

export default function ExerciseAnimation({
  category,
  width = 300,
  height = 200,
}: {
  category?: string | null;
  width?: number;
  height?: number;
}) {
  const Anim = ANIM_MAP[category?.toLowerCase() ?? ""] ?? DeadliftAnim;
  return (
    <View style={{ backgroundColor: "#09090f", overflow: "hidden" }}>
      <Anim width={width} height={height} />
    </View>
  );
}
