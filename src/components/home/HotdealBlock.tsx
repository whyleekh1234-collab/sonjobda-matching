"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { dateLabel, discountRate, listHotdeals, timeLabel, won, type Hotdeal } from "@/lib/data/hotdeals";
import { reportFailure } from "@/lib/errorMessage";

// 웨비나 핫딜 소개. 히어로 바로 아래.
//
// 실제 핫딜은 로그인한 의뢰사에게만 보인다 — 할인가가 경쟁 파트너사에
// 보이지 않게 하기로 한 규칙이다. 그 밖의 방문자에게는 예시 한 장을
// 보여 주고, 예시라고 적어 둔다.

type Card = Pick<Hotdeal, "title" | "event_date" | "start_time" | "end_time" | "list_price" | "deal_price" | "includes">;

function DealCard({ deal, when, sample }: { deal: Omit<Card, "event_date">; when: string; sample?: boolean }) {
  return (
    <div className={`flex flex-col ${sample ? "" : "h-full"} rounded-2xl bg-white p-5 text-left shadow-[0_16px_40px_rgba(11,20,55,0.18)] sm:p-6`}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-primary">{when} {timeLabel(deal)}</span>
        {sample && <span className="shrink-0 rounded-full bg-[#eef1f7] px-2.5 py-1 text-xs font-semibold text-[#4a5168]">예시</span>}
      </div>
      <p className="mt-2 break-keep text-lg font-bold text-[#0b1020]">{deal.title}</p>
      <p className="mt-1 line-clamp-2 break-keep text-sm text-[#4a5168]">{deal.includes}</p>
      <div className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-5">
        <span className="text-2xl font-extrabold text-red-600">{discountRate(deal)}%</span>
        <span className="text-2xl font-extrabold tabular-nums tracking-tight text-[#0b1020]">{won(deal.deal_price)}</span>
        <span className="text-sm tabular-nums text-[#6b7287] line-through">{won(deal.list_price)}</span>
      </div>
    </div>
  );
}

const SAMPLE = {
  title: "의료진 대상 실시간 웨비나", start_time: "19:00", end_time: "20:30",
  list_price: 8000000, deal_price: 5200000, includes: "플랫폼, 실시간 송출, 녹화본",
};

export default function HotdealBlock() {
  const { user, isLoading } = useAuth();
  const [deals, setDeals] = useState<Hotdeal[]>([]);
  const isClient = user?.activeRole === "client";
  const canPost = user?.activeRole === "partner" && !!user.partnerCategories?.includes("마케팅 대행");
  const userId = user?.id;

  useEffect(() => {
    if (!userId || !isClient) return;
    let alive = true;
    listHotdeals()
      .then((d) => alive && setDeals(d.filter((x) => x.can_apply).slice(0, 3)))
      .catch((err) => reportFailure("메인 핫딜 불러오기", err instanceof Error ? err.message : String(err)));
    return () => { alive = false; };
  }, [userId, isClient]);

  // 다른 분야 파트너사는 올릴 수도 볼 수도 없다.
  if (!isLoading && user && !isClient && !canPost) return null;

  const live = isClient ? deals : [];
  const href = user ? "/hotdeals" : "/login";
  const label = canPost ? "핫딜 올리기" : "핫딜 보러 가기";

  return (
    <section id="hotdeal" className="scroll-mt-28 bg-[#f4f6fa] px-3 pb-4 sm:px-4">
      <div className="mx-auto max-w-[1400px] overflow-hidden rounded-[2rem] bg-gradient-to-br from-primary to-[#1a2f8f] px-5 py-10 sm:rounded-[2.5rem] sm:px-10 sm:py-14">
        <div className={`mx-auto grid max-w-6xl gap-8 ${live.length > 1 ? "" : "lg:grid-cols-[1.2fr_1fr] lg:items-center lg:gap-16"}`}>
          <div>
            <span className="inline-block rounded-full bg-red-600 px-3 py-1 text-xs font-bold text-white">웨비나 핫딜</span>
            <h2 className="mt-4 break-keep text-3xl font-extrabold leading-tight tracking-[-0.03em] text-white sm:text-5xl">
              비어 있는 웨비나 일정,
              <br />
              할인가로 잡으세요
            </h2>
            <p className="mt-4 max-w-xl break-keep text-base leading-relaxed text-white/85">
              파트너사가 비는 날짜를 할인가로 올리면, 의뢰사가 바로 신청합니다.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Link href={href}
                className="group inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-semibold text-[#0b1020] transition-colors hover:bg-[#0b1020] hover:text-white">
                {label}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              {!user && <p className="text-sm text-white/85">로그인한 의뢰사만 볼 수 있습니다.</p>}
            </div>
          </div>
          {live.length > 0 ? (
            <div className={live.length > 1 ? "grid gap-4 md:grid-cols-2 lg:grid-cols-3" : ""}>
              {live.map((d) => (
                <Link key={d.id} href="/hotdeals" className="block transition-transform hover:-translate-y-1">
                  <DealCard deal={d} when={dateLabel(d.event_date)} />
                </Link>
              ))}
            </div>
          ) : (
            <DealCard deal={SAMPLE} when="다음 주 목요일" sample />
          )}
        </div>
      </div>
    </section>
  );
}
