"use client";

import { useState, type ReactNode } from "react";
import { Lock, LockOpen } from "lucide-react";
import { HOME_CATEGORIES } from "./shared";

// 서비스 네 가지. 탭을 누르면 진한 그라데이션 판 위의 「앱 화면」이 바뀐다.
// 문구는 예전 ServicesSection 그대로다. 비공개 매칭의 단계별 공개 범위는
// 실제 시스템 규칙과 같아야 한다(/policy 제5조, supabase/phase14·phase17).

type Tab = {
  id: string;
  label: string;
  title: string;
  points: { t: string; d: string }[];
  screen: ReactNode;
};

const sampleQuotes = [
  { company: "A바이오", amount: "1억 2,000만", duration: "12개월", highlight: false },
  { company: "B메디컬", amount: "9,800만", duration: "10개월", highlight: true },
  { company: "C리서치", amount: "1억 500만", duration: "11개월", highlight: false },
];

const TABS: Tab[] = [
  {
    id: "compare",
    label: "견적 비교",
    title: "하나의 의뢰로 여러 파트너사의 견적을 한눈에",
    points: [
      { t: "한 번의 의뢰, 복수의 견적", d: "의뢰서 하나로 여러 파트너사에게 동시에 견적을 받을 수 있습니다." },
      { t: "금액·기간·업무범위 한눈에", d: "견적서를 나란히 비교하여 가장 합리적인 파트너를 선택하세요." },
      { t: "보류·검토·수락 유연하게", d: "바로 결정하지 않아도 됩니다. 보류 후 나중에 다시 검토할 수 있습니다." },
    ],
    screen: (
      <div className="space-y-2.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6b7287]">받은 견적 3건</p>
        {sampleQuotes.map((q) => (
          <div key={q.company} className={`flex items-center justify-between rounded-xl border p-3.5 ${q.highlight ? "border-primary bg-primary/[0.04] shadow-sm" : "border-[#e6e9f0] bg-white"}`}>
            <div className="flex items-center gap-3">
              <span className={`flex h-9 w-9 items-center justify-center rounded-lg text-sm font-bold text-white ${q.highlight ? "bg-primary" : "bg-[#c5cad6]"}`}>{q.company.charAt(0)}</span>
              <div>
                <p className={`text-sm font-semibold ${q.highlight ? "text-primary" : "text-[#0b1020]"}`}>{q.company}</p>
                <p className="text-xs text-[#6b7287]">{q.duration}</p>
              </div>
            </div>
            <p className={`text-sm font-bold ${q.highlight ? "text-primary" : "text-[#0b1020]"}`}>{q.amount}</p>
          </div>
        ))}
      </div>
    ),
  },
  {
    id: "matching",
    label: "전문 파트너 연결",
    title: "분야를 고르면 그 분야 파트너사에게만 전달됩니다",
    points: [
      { t: "카테고리 기반 자동 분류", d: "서비스 유형을 선택하면 해당 분야의 파트너사에게만 의뢰가 전달됩니다." },
      { t: "구분별 맞춤 양식", d: "의약품, 의료기기, 화장품 등 구분에 따라 최적화된 의뢰서 양식을 제공합니다." },
      { t: "위탁업무 세부 선택", d: "필요한 업무만 골라서 요청하세요. 세부 항목까지 정밀하게 지정할 수 있습니다." },
    ],
    screen: (
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6b7287]">서비스 유형 선택</p>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {HOME_CATEGORIES.map((c, i) => (
            <div key={c.label} className={`rounded-lg border px-3 py-2.5 ${i === 0 ? "border-primary bg-primary/[0.04]" : "border-[#e6e9f0] bg-white"}`}>
              <p className={`text-[13px] font-semibold ${i === 0 ? "text-primary" : "text-[#0b1020]"}`}>{c.label}</p>
              <p className="truncate text-[11px] text-[#6b7287]">{c.desc}</p>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: "saving",
    label: "예산 절감",
    title: "예산 대비 절감액을 대시보드에서 바로",
    points: [
      { t: "복수 견적으로 경쟁 유도", d: "여러 파트너사가 경쟁적으로 견적을 제출하여 합리적인 가격이 형성됩니다." },
      { t: "실시간 절감액 확인", d: "대시보드에서 예산 대비 실제 비용 절감액을 바로 확인할 수 있습니다." },
      { t: "투명한 비용 구조", d: "금액, 기간, 업무범위가 명확히 기재된 견적서로 합리적 판단이 가능합니다." },
    ],
    screen: (
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6b7287]">Phase III CRO 위탁 프로젝트 (예시)</p>
        <div className="mt-4 space-y-4">
          <div>
            <div className="flex justify-between text-sm"><span className="text-[#6b7287]">예상 예산</span><span className="font-semibold text-[#0b1020]">1억 5,000만</span></div>
            <div className="mt-1.5 h-2.5 rounded-full bg-[#eef0f5]"><div className="h-2.5 w-full rounded-full bg-[#c5cad6]" /></div>
          </div>
          <div>
            <div className="flex justify-between text-sm"><span className="text-[#6b7287]">수락 견적</span><span className="font-semibold text-primary">9,800만</span></div>
            <div className="mt-1.5 h-2.5 rounded-full bg-primary/10"><div className="h-2.5 w-[65%] rounded-full bg-primary" /></div>
          </div>
        </div>
        <div className="mt-5 flex items-center justify-between rounded-xl bg-emerald-50 px-4 py-3">
          <span className="text-sm font-medium text-emerald-700">절감액</span>
          <span className="text-lg font-bold text-emerald-600">5,200만 <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs">-34.7%</span></span>
        </div>
      </div>
    ),
  },
  {
    id: "private",
    label: "비공개 매칭",
    title: "최종 매칭 전까지 회사와 연락처는 열리지 않습니다",
    points: [
      { t: "영업 전화가 오지 않습니다", d: "의뢰를 올려도 회사명이 공개되지 않아, 견적 대신 영업 연락부터 받는 일이 없습니다." },
      { t: "조건으로만 비교됩니다", d: "파트너사는 다른 파트너사의 견적을 볼 수 없습니다. 기존 거래관계가 아니라 제시한 조건으로 겨룹니다." },
      { t: "화면이 아니라 권한으로 막습니다", d: "가리는 수준이 아니라 데이터베이스 조회 권한 자체를 제한합니다. 우회 경로가 없습니다." },
    ],
    screen: (
      <div className="space-y-2">
        {[
          { s: "의뢰 등록", st: "의뢰사 비공개", open: false },
          { s: "견적 제출", st: "연락처 비공개", open: false },
          { s: "1차 선정 (최대 5곳)", st: "여전히 비공개", open: false },
          { s: "최종 매칭 확정", st: "상호 공개", open: true },
        ].map((x, i) => (
          <div key={x.s} className={`flex items-center gap-3 rounded-xl border p-3 ${x.open ? "border-primary bg-primary/[0.04]" : "border-[#e6e9f0] bg-white"}`}>
            <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${x.open ? "bg-primary text-white" : "bg-[#eef0f5] text-[#6b7287]"}`}>
              {x.open ? <LockOpen className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            </span>
            <p className={`flex-1 text-sm font-semibold ${x.open ? "text-primary" : "text-[#0b1020]"}`}>{i + 1}. {x.s}</p>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${x.open ? "bg-primary/10 text-primary" : "bg-[#eef0f5] text-[#6b7287]"}`}>{x.st}</span>
          </div>
        ))}
      </div>
    ),
  },
];

export default function FeatureTabs() {
  const [active, setActive] = useState(TABS[0].id);
  const tab = TABS.find((t) => t.id === active)!;

  return (
    <section id="services" className="bg-[#f4f6fa] py-14 sm:py-32">
      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        {/* 큰 소개 문장: 앞은 진하게, 뒤는 흐리게 */}
        <p className="mx-auto max-w-5xl text-balance break-keep text-center text-xl font-medium leading-snug tracking-tight text-[#0b1020] sm:text-[2.5rem] sm:leading-[1.2]">
          견적 비교, 전문 파트너 연결,
          <br className="sm:hidden" /> 예산 절감, 비공개 매칭.
          <span className="mt-2 block text-[#0b1020]/35">
            마케팅부터 개발, 구매, 생산까지
            <br /> 필요한 전문 파트너를 한{"\u00a0"}곳에서 찾으세요.
          </span>
        </p>

        {/* 탭 */}
        <div className="mt-8 flex justify-center sm:mt-16">
          <div role="tablist" className="grid w-full grid-cols-2 gap-1 rounded-3xl bg-white p-1.5 sm:inline-flex sm:w-auto sm:max-w-full sm:rounded-full shadow-sm ring-1 ring-black/5">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={active === t.id}
                onClick={() => setActive(t.id)}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-colors sm:px-5 ${
                  active === t.id ? "bg-[#0b1020] text-white" : "text-[#6b7287] hover:text-[#0b1020]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* 그라데이션 판 + 앱 화면 */}
        <div className="relative mt-4 overflow-hidden rounded-3xl sm:mt-8 sm:rounded-[2rem] bg-gradient-to-br from-[#1e3a8a] via-primary to-[#06b6d4] px-4 py-6 sm:px-10 sm:py-16">
          <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/15 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-32 left-10 h-96 w-96 rounded-full bg-accent-indigo/40 blur-3xl" />

          <div className="relative mx-auto grid max-w-5xl items-center gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
            {/* 앱 창 */}
            <div className="overflow-hidden rounded-2xl bg-white shadow-2xl shadow-black/20">
              <div className="flex items-center gap-1.5 border-b border-[#eef0f5] px-4 py-3">
                <span className="h-2.5 w-2.5 rounded-full bg-[#ff6159]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#28c941]" />
                <span className="ml-3 text-xs font-medium text-[#6b7287]">손잡다매칭 · {tab.label}</span>
              </div>
              <div className="min-h-[300px] p-4 sm:p-6">{tab.screen}</div>
            </div>

            {/* 설명 */}
            <div className="text-white">
              <h3 className="text-balance break-keep text-xl font-bold leading-snug tracking-tight sm:text-3xl">{tab.title}</h3>
              <ul className="mt-5 space-y-4 sm:mt-8 sm:space-y-5">
                {tab.points.map((p) => (
                  <li key={p.t} className="border-t border-white/20 pt-4">
                    <p className="font-semibold">{p.t}</p>
                    <p className="mt-1 break-keep text-sm leading-relaxed text-white/70">{p.d}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
