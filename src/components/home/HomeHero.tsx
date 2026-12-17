"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import HeroDemo from "./HeroDemo";

// 히어로. 왼쪽은 큰 제목·설명·버튼, 오른쪽은 저절로 넘어가는 예시 화면.
// 아래 유리 카드에는 이 서비스가 실제로 지키는 규칙만 적는다 — 근거 없는
// 숫자(절감률 등)는 넣지 않는다.

const FACTS = [
  { k: "8개", v: "헬스케어 전문 분야" },
  { k: "1장", v: "의뢰서 하나로 여러 견적" },
  { k: "최대 5곳", v: "1차 선정 후 보완 견적" },
  { k: "비공개", v: "최종 매칭 전까지 회사\u2060·\u2060연락처" },
];

export default function HomeHero() {
  const { user } = useAuth();
  const isClient = !!user?.roles?.includes("client");
  const primaryHref = user ? (isClient ? "/request/new" : "/dashboard/partner") : "/signup";
  const primaryLabel = user ? (isClient ? "새 의뢰 등록" : "받은 의뢰 보기") : "의뢰사로 시작하기";

  return (
    <section className="relative overflow-hidden bg-[#f4f6fa]">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 left-1/4 h-[30rem] w-[44rem] rounded-full bg-primary/15 blur-[120px]" />
        <div className="absolute top-32 -right-24 h-96 w-96 rounded-full bg-accent-cyan/20 blur-[120px]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-5 pb-10 pt-10 sm:px-6 sm:pb-16 sm:pt-24 lg:px-8 lg:pb-20 lg:pt-28">
        <div className="grid items-center gap-10 sm:gap-12 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-primary shadow-sm ring-1 ring-black/5">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              헬스케어 전문 매칭 플랫폼
            </span>
            <h1 className="mt-6 text-[clamp(2.25rem,12.5vw,3.5rem)] font-extrabold leading-none sm:leading-[0.95] tracking-[-0.045em] text-[#0b1020] sm:text-7xl xl:text-[5.75rem]">
              Search less,
              <br />
              <span className="bg-gradient-to-r from-primary via-accent-indigo to-accent-cyan bg-clip-text text-transparent">
                Connect
              </span>{" "}
              more
            </h1>
            <p className="mt-5 max-w-xl break-keep text-base leading-relaxed sm:mt-7 sm:text-lg text-[#3b4256]">
              찾느라 쏟는 시간은 줄이고, 딱 맞는 파트너와 연결되세요. 마케팅부터
              개발, 구매, 생산까지 검증된 전문 파트너를 한{"\u00a0"}곳에서.
            </p>
            <div className="mt-7 flex flex-col gap-2.5 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6 sm:gap-y-3">
              <Link
                href={primaryHref}
                className="group inline-flex items-center justify-center gap-2 rounded-full bg-[#0b1020] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-primary"
              >
                {primaryLabel}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              {!user && (
                <Link
                  href="/signup"
                  className="inline-flex items-center justify-center rounded-full border border-[#0b1020]/20 bg-white px-5 py-3 text-sm font-semibold text-[#0b1020] shadow-sm transition-colors hover:border-[#0b1020] hover:bg-[#0b1020] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                >
                  파트너사로 견적 내기
                </Link>
              )}
            </div>
          </div>

          <HeroDemo />
        </div>

        {/* 떠 있는 유리 카드 */}
        <div className="mt-10 grid grid-cols-2 gap-3 sm:mt-16 sm:gap-4 lg:mt-20 lg:grid-cols-4 lg:gap-5">
          {FACTS.map((f) => (
            <div
              key={f.v}
              className="flex flex-col justify-between rounded-2xl border border-white/80 bg-white/60 p-4 text-center shadow-[0_8px_30px_rgba(37,99,235,0.08)] backdrop-blur-md sm:p-6"
            >
              <p className="text-balance break-keep text-[13px] font-semibold text-[#2a3145] sm:text-[15px]">{f.v}</p>
              <p className="mt-3 text-[1.75rem] font-light sm:mt-5 tracking-tight text-primary sm:text-4xl">{f.k}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
