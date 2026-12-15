"use client";

import { useEffect, useState } from "react";
import { Check, Lock, LockOpen } from "lucide-react";

// 히어로 오른쪽의 움직이는 예시 화면. 의뢰 → 견적 도착 → 1차 선정 →
// 최종 매칭이 저절로 넘어가며 이 서비스가 어떻게 돌아가는지 몇 초 안에
// 보여 준다. 실제 데이터가 아니라는 것을 화면에 적어 둔다.
//
// 저절로 계속 넘어간다. 단계나 점을 누르면 8초 멈췄다가 다시 돈다.

export const DEMO_STEPS = ["의뢰 등록", "견적 도착", "1차 선정", "최종 매칭"] as const;

// 예시 세 가지를 번갈아 보여 준다. 임상만 보이면 마케팅·인쇄물 쪽 회원은
// 「우리 얘기가 아니네」 하고 나간다.
const SCENARIOS = [
  {
    meta: "CRO · 예산 3억원 ~ 5억원",
    title: "Phase II 고혈압 치료제 임상시험",
    quotes: [
      { name: "A리서치", amount: "3억 2,000만", period: "14개월" },
      { name: "B바이오", amount: "2억 8,500만", period: "12개월" },
      { name: "C메디컬", amount: "3억 600만", period: "13개월" },
    ],
  },
  {
    meta: "마케팅 대행 · 웨비나 · 예산 3천만원 ~ 5천만원",
    title: "당뇨 치료제 의료진 대상 웨비나 3회",
    quotes: [
      { name: "A커뮤니케이션", amount: "4,200만", period: "실시간·녹화 3회" },
      { name: "B미디어", amount: "3,650만", period: "실시간 3회" },
      { name: "C이벤트", amount: "3,980만", period: "실시간 3회" },
    ],
  },
  {
    meta: "마케팅 대행 · 인쇄물 제작 · 예산 500만원 ~ 1천만원",
    title: "환자용 질환 안내 팜플렛 3,000부",
    quotes: [
      { name: "A디자인", amount: "820만", period: "디자인+인쇄 · 3주" },
      { name: "B프린팅", amount: "690만", period: "디자인+인쇄 · 2주" },
      { name: "C애드", amount: "760만", period: "인쇄만 · 10일" },
    ],
  },
];

export default function HeroDemo() {
  // tick 하나로 단계와 예시를 함께 센다. 단계 4개 × 예시 3개를 계속 돈다.
  const [tick, setTick] = useState(0);
  // 사용자가 단계나 점을 누르면 잠시 멈췄다가 다시 돈다.
  const [paused, setPaused] = useState(false);
  const step = tick % DEMO_STEPS.length;
  const scene = Math.floor(tick / DEMO_STEPS.length) % SCENARIOS.length;

  useEffect(() => {
    const wait = paused ? 8000 : 2800;
    const t = setTimeout(() => {
      setPaused(false);
      setTick((n) => n + 1);
    }, wait);
    return () => clearTimeout(t);
  }, [tick, paused]);

  const jump = (nextScene: number, nextStep: number) => {
    setTick(nextScene * DEMO_STEPS.length + nextStep);
    setPaused(true);
  };

  const sc = SCENARIOS[scene];
  const QUOTES = sc.quotes;
  const quotesShown = step === 0 ? 0 : 3;
  const shortlisted = (i: number) => step >= 2 && i !== 0;
  const matched = (i: number) => step >= 3 && i === 1;

  return (
    <div className="rounded-3xl border border-white/70 bg-white/70 p-3 shadow-[0_20px_60px_rgba(11,20,55,0.12)] backdrop-blur-xl">
      {/* 단계 */}
      <div className="grid grid-cols-4 gap-1 rounded-2xl bg-[#eef1f7] p-1">
        {DEMO_STEPS.map((s, i) => (
          <button
            key={s}
            type="button"
            onClick={() => jump(scene, i)}
            className={`rounded-xl px-1 py-2 text-[11px] font-semibold transition-colors sm:text-xs ${
              i === step ? "bg-white text-primary shadow-sm" : i < step ? "text-[#0b1020]/70" : "text-[#0b1020]/35"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="mt-3 rounded-2xl bg-white p-4 sm:p-5">
        {/* 의뢰 카드 */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-[#6b7287]">{sc.meta}</p>
            <p className="mt-0.5 truncate text-sm font-bold text-[#0b1020]">{sc.title}</p>
          </div>
          <span
            className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold transition-colors ${
              step >= 3 ? "bg-primary/10 text-primary" : "bg-[#eef1f7] text-[#6b7287]"
            }`}
          >
            {step >= 3 ? <LockOpen className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
            {step >= 3 ? "연락처 공개" : "회사명 비공개"}
          </span>
        </div>

        {/* 견적 */}
        <div className="relative mt-4 space-y-2">
          {QUOTES.map((q, i) => {
            const shown = i < quotesShown;
            return (
              <div
                key={sc.title + q.name}
                style={{ transitionDelay: shown ? `${i * 120}ms` : "0ms" }}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-all duration-500 ${
                  shown ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
                } ${matched(i) ? "border-primary bg-primary/[0.05]" : shortlisted(i) ? "border-primary/30" : "border-[#e6e9f0]"} ${
                  step >= 3 && !matched(i) ? "opacity-40" : ""
                }`}
              >
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold ${
                    matched(i) ? "bg-primary text-white" : shortlisted(i) ? "bg-primary/10 text-primary" : "bg-[#eef1f7] text-[#6b7287]"
                  }`}
                >
                  {shortlisted(i) ? <Check className="h-3.5 w-3.5" /> : q.name.charAt(0)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-[#0b1020]">{q.name}</p>
                  <p className="text-[11px] text-[#6b7287]">{q.period}</p>
                </div>
                <p className={`text-[13px] font-bold ${matched(i) ? "text-primary" : "text-[#0b1020]"}`}>{q.amount}</p>
              </div>
            );
          })}
          {quotesShown === 0 && (
            <p className="absolute inset-0 flex items-center justify-center text-center text-xs text-[#6b7287]">
              해당 분야 파트너사에게 의뢰가 전달되었습니다
              <span className="ml-1 inline-flex gap-0.5 align-middle">
                <span className="h-1 w-1 animate-bounce rounded-full bg-[#6b7287]" />
                <span className="h-1 w-1 animate-bounce rounded-full bg-[#6b7287] [animation-delay:120ms]" />
                <span className="h-1 w-1 animate-bounce rounded-full bg-[#6b7287] [animation-delay:240ms]" />
              </span>
            </p>
          )}
        </div>
      </div>

      {/* 하단 계기판 */}
      <div className="mt-3 grid grid-cols-3 divide-x divide-white/10 rounded-2xl bg-[#0b1437] px-1 py-3 text-center text-white">
        <div className="px-3">
          <p className="text-[10px] text-white/50">받은 견적</p>
          <p className="mt-0.5 text-lg font-semibold tabular-nums">{quotesShown}건</p>
        </div>
        <div className="px-3">
          <p className="text-[10px] text-white/50">1차 선정</p>
          <p className="mt-0.5 text-lg font-semibold tabular-nums">{step >= 2 ? 2 : 0}곳</p>
        </div>
        <div className="px-3">
          <p className="text-[10px] text-white/50">상호 공개</p>
          <p className="mt-0.5 text-lg font-semibold">{step >= 3 ? "1곳" : "—"}</p>
        </div>
      </div>
      <div className="mt-2.5 flex items-center justify-center gap-3">
        <div className="flex gap-1.5">
          {SCENARIOS.map((x, i) => (
            <button
              key={x.title}
              type="button"
              aria-label={`예시 ${i + 1}`}
              onClick={() => jump(i, 0)}
              className={`h-1.5 rounded-full transition-all ${i === scene ? "w-5 bg-primary" : "w-1.5 bg-[#0b1020]/20"}`}
            />
          ))}
        </div>
        <p className="text-[10px] text-[#6b7287]">예시 화면입니다</p>
      </div>
    </div>
  );
}
