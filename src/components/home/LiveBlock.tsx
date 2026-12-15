"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { listOpenCounts, type OpenCount } from "@/lib/data/openBoard";
import { reportFailure } from "@/lib/errorMessage";
import { HOME_CATEGORIES, useCategoryNavigate } from "./shared";

// 어두운 둥근 블록. 위에는 실시간 전광판, 아래에는 분야가 흘러가는 흰 카드.
//
// 전광판 규칙은 예전 OpenBoardSection과 같다 — 띄울 의뢰가 없으면 숫자
// 부분만 빠지고 블록과 분야 띠는 남는다. "0건"이라고 적어 두지 않는다.

const ORDER = HOME_CATEGORIES.map((c) => c.label);

export default function LiveBlock() {
  const { user } = useAuth();
  const go = useCategoryNavigate();
  const [rows, setRows] = useState<OpenCount[] | null>(null);

  useEffect(() => {
    let alive = true;
    listOpenCounts()
      .then((d) => alive && setRows(d))
      .catch((err) => {
        reportFailure("전광판 불러오기", err instanceof Error ? err.message : String(err));
        if (alive) setRows([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  const open = (rows ?? [])
    .filter((r) => r.count > 0)
    .sort((a, b) => {
      const ia = ORDER.indexOf(a.category);
      const ib = ORDER.indexOf(b.category);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
  const total = open.reduce((s, r) => s + r.count, 0);
  const href = user ? "/dashboard/partner" : "/signup";

  return (
    <section className="bg-[#f4f6fa] px-3 sm:px-4">
      <div className="mx-auto max-w-[1400px] overflow-hidden rounded-[2rem] bg-[#0b1437] px-5 pb-5 pt-12 sm:rounded-[2.5rem] sm:px-10 sm:pb-8 sm:pt-16">
        {total > 0 && (
          <div className="mx-auto grid max-w-6xl gap-10 pb-12 lg:grid-cols-[auto_1fr] lg:items-end lg:gap-16 lg:pb-16">
            <div>
              <p className="flex items-center gap-2 text-sm font-medium text-white/60">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                지금 견적을 기다리는 의뢰
              </p>
              <p className="mt-3 text-7xl font-light tracking-tight text-white sm:text-8xl">
                <span className="board-count tabular-nums">{total}</span>
                <span className="ml-2 text-3xl text-white/50">건</span>
              </p>
            </div>
            <div>
              <ul className="flex flex-wrap gap-2">
                {open.map((r, i) => (
                  <li key={r.category}>
                    <Link
                      href={href}
                      className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] py-2 pl-4 pr-2 text-sm text-white/85 transition-colors hover:border-white/30 hover:bg-white/10"
                    >
                      {r.category}
                      <span
                        className="board-count rounded-full bg-emerald-400/15 px-2 py-0.5 text-xs font-semibold tabular-nums text-emerald-300"
                        style={{ animationDelay: `${i * 0.22}s` }}
                      >
                        {r.count}건
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-white/35">
                  마감일이 지나지 않은 의뢰만 셉니다. 분야는 가입할 때 고른 것만 보입니다.
                </p>
                <Link href={href} className="text-sm font-semibold text-white transition-colors hover:text-emerald-300">
                  파트너사로 견적 내기 →
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* 흐르는 분야 띠 */}
        <div className="flex items-center gap-6 overflow-hidden rounded-2xl bg-white py-5 pl-6 sm:rounded-3xl sm:py-7 sm:pl-10">
          <p className="shrink-0 text-base font-bold tracking-tight text-[#0b1020] sm:text-lg">전문 분야</p>
          <div className="home-marquee relative flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]">
            <div className="home-marquee-track flex w-max">
              {[...HOME_CATEGORIES, ...HOME_CATEGORIES].map((c, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => go(c.label)}
                  aria-hidden={i >= HOME_CATEGORIES.length}
                  tabIndex={i >= HOME_CATEGORIES.length ? -1 : 0}
                  className="mr-10 whitespace-nowrap text-lg font-semibold sm:mr-14 tracking-tight text-[#0b1020]/45 transition-colors hover:text-primary sm:text-xl"
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
