"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Lock, Pause, Play } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import {
  dateLabel, ddayLabel, discountRate, listHotdeals, listPublicHotdeals, timeLabel, won, type PublicHotdeal,
} from "@/lib/data/hotdeals";
import { listOpenCounts, type OpenCount } from "@/lib/data/openBoard";
import { reportFailure } from "@/lib/errorMessage";
import { HOME_CATEGORIES } from "./shared";

// 메인 전광판. 히어로 바로 아래에서 「웨비나 핫딜」과 「견적 기다리는
// 의뢰」가 번갈아 저절로 넘어간다.
//
// 의뢰는 분야와 건수만 보인다(46단계). 제목은 의뢰사의 사업 계획이라
// 싣지 않는다. 마감 전 의뢰가 없으면 "0건" 대신 안내 문구가 나온다.
//
// 핫딜 가격은 로그인한 의뢰사에게만 보인다 — 할인가가 경쟁 파트너사에 보이지
// 않게 하기로 한 규칙이다. 화면에서 가리는 것이 아니라 서버가 아예 주지
// 않는다(59단계). 실제 핫딜을 앞에 두고 빈 자리는 예시로 채운다. 예시에는
// 「예시」라고 적어 둔다.

type Price = { list_price: number; deal_price: number };
type Slide = {
  key: string;
  title: string;
  when: string;
  dday: string;
  includes: string;
  price: Price | null;
  sample?: boolean;
};

const SAMPLES: Slide[] = [
  {
    key: "s1", sample: true, title: "의료진 대상 실시간 웨비나", when: "다음 주 목요일 19:00 ~ 20:30", dday: "신청 마감 D-3",
    includes: "플랫폼, 실시간 송출, 녹화본", price: { list_price: 8000000, deal_price: 5200000 },
  },
  {
    key: "s2", sample: true, title: "스튜디오 촬영 웨비나", when: "다음 주 화요일 12:00 ~ 13:00", dday: "신청 마감 D-1",
    includes: "스튜디오, 촬영 인력, 편집본", price: { list_price: 6000000, deal_price: 4200000 },
  },
  {
    key: "s3", sample: true, title: "학회 연계 온라인 심포지엄", when: "이달 마지막 금요일 18:00 ~ 20:00", dday: "신청 마감 D-7",
    includes: "사전 등록 페이지, 송출, 참석자 리포트", price: { list_price: 12000000, deal_price: 9000000 },
  },
  {
    key: "s4", sample: true, title: "신제품 출시 기념 웨비나", when: "다음 주 수요일 19:30 ~ 21:00", dday: "신청 마감 D-2",
    includes: "연자 섭외 지원, 실시간 송출, 질의응답 운영", price: { list_price: 9000000, deal_price: 6300000 },
  },
  {
    key: "s5", sample: true, title: "점심시간 제품 교육 웨비나", when: "이번 주 금요일 12:30 ~ 13:00", dday: "신청 마감 D-1",
    includes: "플랫폼, 진행 인력, 시청 통계", price: { list_price: 4000000, deal_price: 2800000 },
  },
  {
    key: "s6", sample: true, title: "해외 연자 동시통역 웨비나", when: "다음 달 첫째 주 화요일 20:00 ~ 21:30", dday: "신청 마감 D-10",
    includes: "동시통역, 해외 연결, 녹화본", price: { list_price: 15000000, deal_price: 10500000 },
  },
  {
    key: "s7", sample: true, title: "의료기기 시연 라이브", when: "다음 달 둘째 주 목요일 18:30 ~ 19:30", dday: "신청 마감 D-14",
    includes: "스튜디오, 근접 촬영, 하이라이트 편집본", price: { list_price: 7000000, deal_price: 5600000 },
  },
];

const BOARD_SIZE = 7; // 전광판 장수. 실제 핫딜이 모자라면 예시로 채운다
const INTERVAL = 5000;
const REFRESH = 60_000; // 켜 둔 화면에도 새 의뢰가 잡히도록 1분마다 다시 센다

const ORDER = HOME_CATEGORIES.map((c) => c.label);
const rank = (c: string) => (ORDER.indexOf(c) + 100) % 100;

// 병원·기관은 의뢰만 할 수 있다. 무엇을 맡길 수 있는지가 먼저 보이게 한다.
// 적힌 업무는 모두 의뢰서 양식(request/new, marketingSpec)에 있는 항목이다.
type Guide = { category: string; title: string; works: string[] };
const HOSPITAL_GUIDES: Guide[] = [
  { category: "CRO", title: "연구자 주도 임상, 함께할 CRO를 찾아보세요", works: ["IRB 제출·보고", "모니터링", "통계분석"] },
  { category: "소모품 공급", title: "연구에 쓸 인쇄물과 키트를 한 번에 맡기세요", works: ["동의서·증례기록서·라벨 인쇄", "채혈·검체 키트 제작", "검체 운송 키트"] },
  { category: "마케팅 대행", title: "학술 심포지엄, 준비부터 운영까지 맡기세요", works: ["행사장 섭외·현장 운영", "온라인 송출·녹화", "참석자 등록 관리"] },
];

type Item = { kind: "guide"; key: string; guide: Guide } | { kind: "deal"; key: string; deal: Slide } | { kind: "request"; key: string };

const BADGE = {
  deal: { label: "웨비나 핫딜", color: "bg-red-600 text-white", line: "파트너사의 비어 있는 일정을 할인가로 잡으세요" },
  request: { label: "견적 요청", color: "bg-emerald-400 text-[#0b1020]", line: "의뢰사의 의뢰에 견적으로 응답하세요" },
  guide: { label: "병원 · 기관", color: "bg-white text-primary", line: "의뢰서 하나로 여러 파트너사의 견적을 받아보세요" },
};

export default function HotdealBlock() {
  const { user, isLoading } = useAuth();
  const [deals, setDeals] = useState<PublicHotdeal[]>([]);
  const [prices, setPrices] = useState<Record<string, Price>>({});
  const [open, setOpen] = useState<OpenCount[]>([]);
  const [index, setIndex] = useState(0);
  const [stopped, setStopped] = useState(false); // 정지 버튼
  const [hold, setHold] = useState(false); // 마우스를 올렸거나 안에 초점이 있을 때

  const userId = user?.id;
  const isClient = user?.activeRole === "client";
  const isHospital = isClient && user?.orgType === "hospital";
  const isPartner = user?.activeRole === "partner";
  const canPost = isPartner && !!user.partnerCategories?.includes("마케팅 대행");

  useEffect(() => {
    let alive = true;
    listPublicHotdeals()
      .then((d) => alive && setDeals(d))
      .catch((err) => reportFailure("메인 핫딜 불러오기", err instanceof Error ? err.message : String(err)));
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!userId || !isClient) return;
    let alive = true;
    listHotdeals()
      .then((d) => alive && setPrices(Object.fromEntries(d.map((x) => [x.id, x]))))
      .catch((err) => reportFailure("메인 핫딜 가격 불러오기", err instanceof Error ? err.message : String(err)));
    return () => { alive = false; };
  }, [userId, isClient]);

  useEffect(() => {
    let alive = true;
    const load = () =>
      listOpenCounts()
        .then((d) => alive && setOpen(d.filter((r) => r.count > 0).sort((a, b) => rank(a.category) - rank(b.category))))
        .catch((err) => reportFailure("전광판 의뢰 건수 불러오기", err instanceof Error ? err.message : String(err)));
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, REFRESH);
    return () => { alive = false; clearInterval(t); };
  }, []);

  const real: Slide[] = deals.map((d) => ({
    key: d.id, title: d.title, when: `${dateLabel(d.event_date)} ${timeLabel(d)}`, dday: ddayLabel(d.apply_by),
    includes: d.includes, price: isClient ? prices[d.id] ?? null : null,
  }));

  const total = open.reduce((n, r) => n + r.count, 0);
  // 의뢰 장은 파트너사에게 하는 말이라 의뢰사에게는 빼고 핫딜만 보인다.
  // 병원·기관은 그 자리에 맡길 수 있는 업무 안내가 들어간다.
  // 실제 의뢰가 있으면 핫딜과 번갈아(3장), 안내뿐이면 한 번만 나온다.
  const requestCount = isHospital ? HOSPITAL_GUIDES.length : isClient ? 0 : total > 0 ? 3 : 1;
  const need = BOARD_SIZE - requestCount;
  // 다른 분야 파트너사는 핫딜을 올릴 수도 신청할 수도 없어 의뢰만 본다.
  const slides = isPartner && !canPost ? [] : [...real, ...SAMPLES.slice(0, Math.max(0, need - real.length))];
  // 파트너사는 의뢰부터 본다. 비회원에게는 핫딜이 예시뿐이면 실제 의뢰를 앞세운다.
  const requestFirst = isPartner || isHospital || (total > 0 && real.length === 0);
  const items: Item[] = [];
  slides.forEach((deal, i) => {
    const add = i < requestCount;
    const req: Item = isHospital && add
      ? { kind: "guide", key: `g${i}`, guide: HOSPITAL_GUIDES[i] }
      : { kind: "request", key: `r${i}` };
    if (add && requestFirst) items.push(req);
    items.push({ kind: "deal", key: deal.key, deal });
    if (add && !requestFirst) items.push(req);
  });
  if (!slides.length) items.push({ kind: "request", key: "r0" });

  const count = items.length;
  const now = index % count;
  const current = items[now];

  useEffect(() => {
    if (stopped || hold || count < 2) return;
    const t = setTimeout(() => setIndex((i) => (i + 1) % count), INTERVAL);
    return () => clearTimeout(t);
  }, [now, stopped, hold, count]);

  if (!isLoading && user && !isClient && !isPartner) return null;

  const cta =
    current.kind === "deal"
      ? { href: user ? "/hotdeals" : "/login", label: canPost ? "핫딜 올리기" : user ? "핫딜 보러 가기" : "로그인하고 신청하기" }
      : current.kind === "guide"
        ? { href: `/request/new?category=${encodeURIComponent(current.guide.category)}`, label: "의뢰 등록하기" }
      : isPartner
        ? { href: "/dashboard/partner", label: total > 0 ? "견적 내러 가기" : "받은 의뢰 보기" }
        : { href: "/signup", label: total > 0 ? "파트너사로 견적 내기" : "파트너사로 가입하기" };
  const ctrl = "flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white hover:text-[#0b1020]";

  return (
    <section id="hotdeal" aria-label="웨비나 핫딜과 견적 요청" className="scroll-mt-28 bg-[#f4f6fa] px-3 pb-4 sm:px-4">
      <div
        onMouseEnter={() => setHold(true)}
        onMouseLeave={() => setHold(false)}
        onFocus={(e) => e.target.matches(":focus-visible") && setHold(true)}
        onBlur={() => setHold(false)}
        className="mx-auto max-w-[1400px] overflow-hidden rounded-[2rem] bg-gradient-to-br from-primary to-[#1a2f8f] px-5 py-8 sm:rounded-[2.5rem] sm:px-10 sm:py-12"
      >
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${BADGE[current.kind].color}`}>
              {BADGE[current.kind].label}
            </span>
            <p className="text-sm text-white/85">
              {BADGE[current.kind].line}
            </p>
          </div>

          {/* 모두 같은 칸에 겹쳐 둔다. 가장 긴 것이 높이를 정해서, 넘어갈 때
              아래 화면이 오르내리지 않는다. */}
          <div className="mt-6 grid">
            {items.map((it, i) => (
              <div
                key={it.key}
                inert={i !== now}
                className={`col-start-1 row-start-1 grid gap-5 sm:gap-7 transition-[opacity,transform] duration-500 max-lg:content-between lg:grid-cols-[1.2fr_1fr] lg:items-center lg:gap-16 ${
                  i === now ? "opacity-100" : "pointer-events-none translate-x-6 opacity-0"
                }`}
              >
                {it.kind === "deal" ? <DealSlide s={it.deal} /> : it.kind === "guide" ? <GuideSlide guide={it.guide} /> : <RequestSlide open={open} total={total} />}
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-col-reverse gap-4 sm:mt-8 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
            <Link href={cta.href}
              className="group inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-semibold text-[#0b1020] transition-colors hover:bg-[#0b1020] hover:text-white">
              {cta.label}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            {count > 1 && (
              <div className="flex items-center justify-end gap-2">
                <span className="mr-auto sm:mr-1 text-sm tabular-nums text-white">{now + 1} / {count}</span>
                <button type="button" aria-label="이전" onClick={() => setIndex((now - 1 + count) % count)} className={ctrl}><ChevronLeft className="h-5 w-5" /></button>
                <button type="button" aria-label={stopped ? "자동 넘김 켜기" : "자동 넘김 멈추기"} onClick={() => setStopped(!stopped)} className={ctrl}>
                  {stopped ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                </button>
                <button type="button" aria-label="다음" onClick={() => setIndex((now + 1) % count)} className={ctrl}><ChevronRight className="h-5 w-5" /></button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function DealSlide({ s }: { s: Slide }) {
  return (
    <>
      <div>
        <p className="text-base font-semibold text-white sm:text-lg">{s.when}</p>
        <h2 className="mt-2 line-clamp-3 text-balance break-keep text-[1.625rem] font-extrabold leading-tight tracking-[-0.03em] text-white sm:text-5xl">
          {s.title}
        </h2>
      </div>
      <div className="rounded-2xl bg-white p-5 shadow-[0_16px_40px_rgba(11,20,55,0.18)] sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-bold text-red-600">{s.dday}</span>
          {s.sample && <span className="rounded-full bg-[#eef1f7] px-2.5 py-1 text-xs font-semibold text-[#4a5168]">예시</span>}
        </div>
        <p className="mt-3 text-xs font-semibold text-[#4a5168]">포함 내용</p>
        <p className="mt-1 line-clamp-2 break-keep text-base text-[#0b1020]">{s.includes}</p>
        {s.price ? (
          <div className="mt-5 flex flex-wrap items-baseline gap-x-2">
            <span className="text-xl font-extrabold text-red-600 sm:text-2xl">{discountRate(s.price)}%</span>
            <span className="text-xl font-extrabold tabular-nums sm:text-2xl tracking-tight text-[#0b1020]">{won(s.price.deal_price)}</span>
            <span className="text-[13px] tabular-nums text-[#6b7287] line-through sm:text-sm">{won(s.price.list_price)}</span>
          </div>
        ) : (
          <p className="mt-5 flex items-center gap-2 rounded-lg bg-[#eef1f7] px-3 py-2.5 text-[13px] font-semibold text-[#0b1020] sm:text-sm">
            <Lock className="h-4 w-4 shrink-0" aria-hidden />
            할인가는 로그인한 의뢰사에게만 보입니다
          </p>
        )}
      </div>
    </>
  );
}

function GuideSlide({ guide }: { guide: Guide }) {
  return (
    <>
      <div>
        <p className="text-base font-semibold text-white sm:text-lg">{guide.category}</p>
        <h2 className="mt-2 text-balance break-keep text-[1.625rem] font-extrabold leading-tight tracking-[-0.03em] text-white sm:text-5xl">{guide.title}</h2>
      </div>
      <div className="rounded-2xl bg-white p-5 shadow-[0_16px_40px_rgba(11,20,55,0.18)] sm:p-6">
        <p className="text-xs font-semibold text-[#4a5168]">맡길 수 있는 업무</p>
        <ul className="mt-3 space-y-2.5">
          {guide.works.map((w) => (
            <li key={w} className="flex items-center gap-3 text-[15px] font-semibold text-[#0b1020]">
              <Check className="h-5 w-5 shrink-0 text-primary" aria-hidden />
              {w}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function RequestSlide({ open, total }: { open: OpenCount[]; total: number }) {
  const has = total > 0;
  return (
    <>
      <div>
        <p className="text-base font-semibold text-white sm:text-lg">
          {has ? "지금 올라온 의뢰" : "파트너사를 위한 안내"}
        </p>
        <h2 className="mt-2 text-balance break-keep text-[1.625rem] font-extrabold leading-tight tracking-[-0.03em] text-white sm:text-5xl">
          {has ? <><span className="tabular-nums">{total}</span>건이 견적을 기다립니다</> : "내 분야 의뢰가 올라오면 바로 알려드립니다"}
        </h2>
      </div>
      <div className="rounded-2xl bg-white p-5 shadow-[0_16px_40px_rgba(11,20,55,0.18)] sm:p-6">
        {has ? (
          <>
            <p className="text-xs font-semibold text-[#4a5168]">분야별 의뢰</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {open.map((r) => (
                <li key={r.category} className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#eef1f7] px-3 py-1.5 text-[13px] font-semibold text-[#0b1020] sm:text-sm">
                  {r.category}
                  <span className="tabular-nums text-emerald-700">{r.count}건</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 break-keep text-[13px] text-[#4a5168]">마감 전인 의뢰만 셉니다. 가입할 때 고른 분야의 의뢰만 열람할 수 있습니다.</p>
          </>
        ) : (
          <>
            <p className="text-xs font-semibold text-[#4a5168]">의뢰를 받는 순서</p>
            <ol className="mt-3 space-y-2.5">
              {["가입할 때 전문 분야 선택", "새 의뢰가 올라오면 알림과 이메일", "의뢰 확인 후 견적 제출"].map((t, i) => (
                <li key={t} className="flex items-center gap-3 text-[15px] font-semibold text-[#0b1020]">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">{i + 1}</span>
                  {t}
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </>
  );
}
