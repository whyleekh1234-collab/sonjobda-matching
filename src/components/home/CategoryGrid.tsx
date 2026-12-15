"use client";

import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { HOME_CATEGORIES, useCategoryNavigate } from "./shared";

// 8개 분야 카드. 어두운 판 위에 분야마다 다른 원색 도형을 둔다.
// 도형은 분야를 떠올리게만 할 뿐 설명하지 않는다 — 설명은 아래 글이 한다.

const C = {
  cyan: "#22d3ee", blue: "#3b82f6", pink: "#f472b6", yellow: "#facc15",
  orange: "#fb923c", green: "#34d399", violet: "#a78bfa", rose: "#f43f5e", white: "#f8fafc",
};

const ART: Record<string, ReactNode> = {
  // 임상: 피험자들이 줄지어 선 격자
  CRO: (
    <>
      {[0, 1, 2].map((c) => [0, 1].map((r) => (
        <circle key={`${c}${r}`} cx={34 + c * 26} cy={32 + r * 26} r={11} fill={r === 0 ? C.cyan : C.pink} />
      )))}
      <rect x={23} y={71} width={74} height={14} rx={7} fill={C.blue} />
    </>
  ),
  // 생산: 쌓인 원반
  "CMO/CDMO": (
    <>
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <ellipse cx={60} cy={30 + i * 15} rx={30} ry={8} fill={C.rose} />
          <ellipse cx={60} cy={27 + i * 15} rx={30} ry={8} fill={C.yellow} />
        </g>
      ))}
    </>
  ),
  // 운영: 기둥 하나와 따라붙은 점들
  SMO: (
    <>
      <rect x={52} y={18} width={34} height={64} rx={17} fill={C.blue} />
      {[0, 1, 2].map((i) => <circle key={i} cx={42} cy={30 + i * 20} r={10} fill={C.orange} />)}
      <circle cx={82} cy={72} r={9} fill={C.white} />
    </>
  ),
  // 인허가: 겹친 반원(승인 도장)
  "RA/인허가": (
    <>
      <path d="M24 70 A26 26 0 0 1 76 70 Z" fill={C.violet} />
      <path d="M44 70 A26 26 0 0 1 96 70 Z" fill={C.cyan} opacity={0.9} />
      <rect x={24} y={74} width={72} height={8} rx={4} fill={C.white} />
    </>
  ),
  // 보험: 감싸는 방패꼴
  기업보험: (
    <>
      <path d="M60 16 L88 26 V50 C88 66 76 78 60 84 C44 78 32 66 32 50 V26 Z" fill={C.green} />
      <path d="M60 30 L76 36 V50 C76 60 69 67 60 71 Z" fill={C.white} />
    </>
  ),
  // 소모품: 쌓인 상자
  "소모품 공급": (
    <>
      <rect x={26} y={48} width={30} height={30} rx={6} fill={C.yellow} />
      <rect x={60} y={48} width={30} height={30} rx={6} fill={C.blue} />
      <rect x={43} y={16} width={30} height={30} rx={6} fill={C.pink} />
    </>
  ),
  // 원료: 크기가 다른 알갱이
  "원료·첨가제 공급": (
    <>
      <circle cx={48} cy={50} r={24} fill={C.orange} />
      <circle cx={80} cy={34} r={12} fill={C.cyan} />
      <circle cx={84} cy={66} r={8} fill={C.white} />
      <circle cx={30} cy={24} r={6} fill={C.yellow} />
    </>
  ),
  // 마케팅: 퍼져 나가는 고리
  "마케팅 대행": (
    <>
      <circle cx={40} cy={50} r={14} fill={C.rose} />
      <path d="M58 30 A28 28 0 0 1 58 70" stroke={C.violet} strokeWidth={8} fill="none" strokeLinecap="round" />
      <path d="M74 20 A42 42 0 0 1 74 80" stroke={C.cyan} strokeWidth={8} fill="none" strokeLinecap="round" />
    </>
  ),
};

export default function CategoryGrid() {
  const go = useCategoryNavigate();

  return (
    <section id="categories" className="bg-[#f4f6fa] pb-24 sm:pb-32">
      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-4xl font-extrabold tracking-[-0.035em] text-[#0b1020] sm:text-6xl">
            카테고리별
            <br />
            파트너 찾기
          </h2>
          <p className="max-w-sm break-keep text-base text-[#3b4256]">
            분야를 고르면 그 분야 파트너사에게만 의뢰가 전달됩니다.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {HOME_CATEGORIES.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => go(c.label)}
              className="group flex flex-col rounded-3xl bg-white p-2 text-left ring-1 ring-black/5 transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(11,20,55,0.12)]"
            >
              <div className="relative aspect-[4/3] overflow-hidden rounded-[1.25rem] bg-[#0b1437]">
                <svg viewBox="0 0 120 100" className="absolute inset-0 h-full w-full p-4 transition-transform duration-300 group-hover:scale-105" aria-hidden>
                  {ART[c.label]}
                </svg>
                <ArrowUpRight className="absolute right-3 top-3 h-5 w-5 text-white/0 transition-colors group-hover:text-white/80" />
              </div>
              <div className="px-3 pb-4 pt-4 sm:px-4">
                <p className="text-lg font-bold tracking-tight text-[#0b1020] sm:text-xl">{c.label}</p>
                <p className="mt-1 break-keep text-xs leading-relaxed text-[#6b7287] sm:text-sm">{c.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
