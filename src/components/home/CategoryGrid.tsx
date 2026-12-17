"use client";

import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { HOME_CATEGORIES, useCategoryNavigate } from "./shared";

// 8개 분야 카드. 어두운 판 위에 분야마다 다른 원색 도형을 둔다.
// 그림은 분야가 하는 일을 그대로 그린다(클립보드, 공장, 병원, 승인 도장…).
// 처음에는 추상 도형이었는데 분야와 연결되지 않는다는 의견이 있었다.

const C = {
  cyan: "#22d3ee", blue: "#3b82f6", pink: "#f472b6", yellow: "#facc15",
  orange: "#fb923c", green: "#34d399", violet: "#a78bfa", rose: "#f43f5e", white: "#f8fafc",
};

const LINE = "#cbd5e1";

const ART: Record<string, ReactNode> = {
  // 임상시험 수탁: 체크리스트 클립보드와 캡슐
  CRO: (
    <>
      <rect x={34} y={16} width={48} height={68} rx={6} fill={C.white} />
      <rect x={46} y={10} width={24} height={11} rx={3} fill={C.blue} />
      {[34, 49, 64].map((y) => (
        <g key={y}>
          <circle cx={45} cy={y} r={5} fill={C.green} />
          <path d={`M42.5 ${y} l2 2 3.5-4`} stroke="#0b1437" strokeWidth={1.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <rect x={54} y={y - 2.5} width={20} height={5} rx={2.5} fill={LINE} />
        </g>
      ))}
      <g transform="rotate(-35 92 74)">
        <rect x={78} y={68} width={16} height={12} rx={6} fill={C.pink} />
        <rect x={88} y={68} width={16} height={12} rx={6} fill={C.yellow} />
      </g>
    </>
  ),
  // 위탁생산: 공장과 컨베이어 위 약병
  "CMO/CDMO": (
    <>
      <circle cx={88} cy={16} r={4} fill={C.white} opacity={0.5} />
      <circle cx={95} cy={10} r={3} fill={C.white} opacity={0.35} />
      <rect x={83} y={22} width={10} height={30} fill={C.rose} />
      <path d="M22 78 V46 L38 36 V46 L54 36 V46 L70 36 V78 Z" fill={C.blue} />
      <rect x={70} y={48} width={28} height={30} fill={C.violet} />
      {[28, 42, 56].map((x) => <rect key={x} x={x} y={56} width={8} height={8} rx={1.5} fill={C.cyan} />)}
      <rect x={16} y={86} width={88} height={5} rx={2.5} fill={C.white} />
      {[30, 48, 66, 84].map((x) => (
        <g key={x}>
          <rect x={x - 4} y={76} width={8} height={10} rx={2} fill={C.yellow} />
          <rect x={x - 3} y={73} width={6} height={3} rx={1} fill={C.white} />
        </g>
      ))}
    </>
  ),
  // 임상시험 운영: 병원과 연구 인력
  SMO: (
    <>
      <rect x={30} y={22} width={50} height={62} rx={4} fill={C.white} />
      <rect x={50} y={30} width={10} height={26} rx={2} fill={C.rose} />
      <rect x={42} y={38} width={26} height={10} rx={2} fill={C.rose} />
      <rect x={48} y={66} width={14} height={18} rx={2} fill={C.cyan} />
      <circle cx={95} cy={54} r={7} fill={C.orange} />
      <path d="M83 84 a12 12 0 0 1 24 0 Z" fill={C.orange} />
      <circle cx={18} cy={62} r={5.5} fill={C.yellow} />
      <path d="M9 84 a9 9 0 0 1 18 0 Z" fill={C.yellow} />
    </>
  ),
  // 인허가: 서류와 승인 도장
  "RA/인허가": (
    <>
      <path d="M30 12 H68 L82 26 V84 H30 Z" fill={C.white} />
      <path d="M68 12 V26 H82 Z" fill={LINE} />
      {[[36, 34], [46, 28], [56, 32]].map(([y, w]) => <rect key={y} x={38} y={y} width={w} height={4} rx={2} fill={LINE} />)}
      <circle cx={80} cy={72} r={17} fill={C.violet} />
      <circle cx={80} cy={72} r={12} fill="none" stroke={C.white} strokeWidth={2} />
      <path d="M73 72 l5 5 9-10" stroke={C.white} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  // 보험: 지켜 주는 방패
  기업보험: (
    <>
      <path d="M60 12 L90 23 V48 C90 66 77 79 60 86 C43 79 30 66 30 48 V23 Z" fill={C.green} />
      <path d="M47 49 l9 9 18-20" stroke={C.white} strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  // 소모품: 키트 상자와 시험관
  "소모품 공급": (
    <>
      <rect x={42} y={22} width={9} height={36} rx={4.5} fill={C.cyan} />
      <rect x={55} y={14} width={9} height={44} rx={4.5} fill={C.pink} />
      <rect x={68} y={26} width={9} height={32} rx={4.5} fill={C.green} />
      <path d="M30 50 L22 40 H52 L60 50 Z" fill={C.yellow} />
      <path d="M90 50 L98 40 H68 L60 50 Z" fill={C.yellow} />
      <rect x={30} y={50} width={60} height={34} rx={2} fill={C.orange} />
      <rect x={50} y={62} width={20} height={10} rx={2} fill={C.white} opacity={0.85} />
    </>
  ),
  // 원료·첨가제: 플라스크와 분말 알갱이
  "원료·첨가제 공급": (
    <>
      <path d="M50 12 H70 V18 H66 V40 L88 76 C90 80 87 85 83 85 H37 C33 85 30 80 32 76 L54 40 V18 H50 Z" fill={C.white} />
      <path d="M45 58 H75 L86 77 C87 80 85 83 82 83 H38 C35 83 33 80 34 77 Z" fill={C.cyan} />
      <circle cx={54} cy={71} r={3} fill={C.white} />
      <circle cx={64} cy={66} r={2} fill={C.white} />
      <circle cx={98} cy={80} r={5} fill={C.orange} />
      <circle cx={106} cy={72} r={3} fill={C.yellow} />
      <circle cx={18} cy={80} r={4} fill={C.orange} />
      <circle cx={13} cy={72} r={2.5} fill={C.yellow} />
    </>
  ),
  // 마케팅: 확성기와 퍼지는 소리
  "마케팅 대행": (
    <>
      <path d="M32 42 L68 24 V76 L32 58 Z" fill={C.rose} />
      <rect x={20} y={40} width={14} height={20} rx={3} fill={C.white} />
      <path d="M36 58 L44 78 H52 L46 60 Z" fill={C.white} />
      <path d="M80 38 A15 15 0 0 1 80 62" stroke={C.cyan} strokeWidth={6} fill="none" strokeLinecap="round" />
      <path d="M90 28 A27 27 0 0 1 90 72" stroke={C.violet} strokeWidth={6} fill="none" strokeLinecap="round" />
    </>
  ),
};

export default function CategoryGrid() {
  const go = useCategoryNavigate();

  return (
    <section id="categories" className="bg-[#f4f6fa] pb-14 sm:pb-32">
      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
          <h2 className="text-3xl font-extrabold tracking-[-0.035em] text-[#0b1020] sm:text-6xl">
            카테고리별
            <br className="hidden sm:block" />{" "}
            파트너 찾기
          </h2>
          <p className="max-w-sm break-keep text-[15px] text-[#3b4256]">
            분야를 고르면 그 분야 파트너사에게만 의뢰가 전달됩니다.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 sm:mt-12 gap-3 sm:gap-4 lg:grid-cols-4">
          {HOME_CATEGORIES.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => go(c.label)}
              className="group flex flex-col rounded-2xl bg-white p-1.5 sm:rounded-3xl sm:p-2 text-left ring-1 ring-black/5 transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(11,20,55,0.12)]"
            >
              <div className="relative aspect-[16/9] overflow-hidden rounded-xl sm:aspect-[4/3] sm:rounded-[1.25rem] bg-[#0b1437]">
                <svg viewBox="0 0 120 100" className="absolute inset-0 h-full w-full p-2.5 transition sm:p-4-transform duration-300 group-hover:scale-105" aria-hidden>
                  {ART[c.label]}
                </svg>
                <ArrowUpRight className="absolute right-3 top-3 h-5 w-5 text-white/0 transition-colors group-hover:text-white/80" />
              </div>
              <div className="px-2 pb-3 pt-3 sm:px-4 sm:pb-4 sm:pt-4">
                <p className="text-[15px] font-bold tracking-tight text-[#0b1020] sm:text-xl">{c.label}</p>
                <p className="mt-1 break-keep text-xs leading-relaxed text-[#6b7287] sm:text-sm">{c.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
