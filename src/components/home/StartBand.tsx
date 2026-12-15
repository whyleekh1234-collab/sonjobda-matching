"use client";

import Link from "next/link";
import { ArrowRight, Building2, Handshake } from "lucide-react";

// 맨 아래 시작 구역. 크게 흐르는 글자 띠 아래에 어두운 판과 가입 카드 두 장.

export default function StartBand() {
  const words = Array.from({ length: 6 }, () => "지금 바로 시작하세요");
  return (
    <section className="bg-white">
      <div className="home-marquee overflow-hidden bg-primary py-5 sm:py-7" aria-hidden>
        <div className="home-marquee-track flex w-max">
          {[...words, ...words].map((w, i) => (
            <span key={i} className="mr-12 whitespace-nowrap text-4xl font-extrabold tracking-[-0.04em] text-white sm:mr-20 sm:text-6xl">
              {w}
            </span>
          ))}
        </div>
      </div>

      <div className="bg-[#0b1437] px-5 py-20 sm:px-6 sm:py-24">
        <div className="mx-auto max-w-5xl text-center">
          <p className="break-keep text-lg text-white/70">
            의뢰사라면 최적의 파트너를, 파트너사라면 새로운 프로젝트를 만나보세요.
          </p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            <Link
              href="/signup"
              className="group flex items-center gap-4 rounded-3xl bg-white p-6 text-left transition-transform hover:-translate-y-1"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Building2 className="h-6 w-6" strokeWidth={1.75} />
              </span>
              <span className="flex-1">
                <span className="block text-lg font-bold text-[#0b1020]">의뢰사로 가입</span>
                <span className="block text-sm text-[#6b7287]">파트너를 찾고 있어요</span>
              </span>
              <ArrowRight className="h-5 w-5 text-[#0b1020]/40 transition-transform group-hover:translate-x-1" />
            </Link>
            <Link
              href="/signup"
              className="group flex items-center gap-4 rounded-3xl border border-white/15 bg-white/[0.06] p-6 text-left transition-transform hover:-translate-y-1 hover:bg-white/10"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-white">
                <Handshake className="h-6 w-6" strokeWidth={1.75} />
              </span>
              <span className="flex-1">
                <span className="block text-lg font-bold text-white">파트너사로 가입</span>
                <span className="block text-sm text-white/60">프로젝트를 수주하고 싶어요</span>
              </span>
              <ArrowRight className="h-5 w-5 text-white/40 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
