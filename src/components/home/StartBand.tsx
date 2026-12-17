"use client";

import Link from "next/link";
import { ArrowRight, Building2, Handshake } from "lucide-react";

// 맨 아래 시작 구역. 어두운 판과 가입 카드 두 장.

export default function StartBand() {
  return (
    <section className="bg-white">
      <div className="bg-[#0b1437] px-5 py-12 sm:px-6 sm:py-24">
        <div className="mx-auto max-w-5xl text-center">
          <p className="break-keep text-[15px] leading-relaxed text-white/70 sm:text-lg">
            의뢰사라면 최적의 파트너를,
            <br className="sm:hidden" /> 파트너사라면 새로운 프로젝트를 만나보세요.
          </p>
          <div className="mt-7 grid gap-3 sm:mt-10 sm:gap-4 sm:grid-cols-2">
            <Link
              href="/signup"
              className="group flex items-center gap-3 rounded-3xl sm:gap-4 bg-white p-5 text-left sm:p-6 transition-transform hover:-translate-y-1"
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
              className="group flex items-center gap-3 rounded-3xl sm:gap-4 border border-white/15 bg-white/[0.06] p-5 text-left sm:p-6 transition-transform hover:-translate-y-1 hover:bg-white/10"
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
          <p className="mt-7 text-sm text-white/70">
            가입 전에 먼저 살펴보고 싶다면{" "}
            <Link href="/consult" className="whitespace-nowrap font-semibold text-white underline underline-offset-4 transition-colors hover:text-emerald-300">
              데모 신청하기
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
