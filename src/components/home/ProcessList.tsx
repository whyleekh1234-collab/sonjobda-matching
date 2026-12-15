"use client";

import { useState } from "react";

// 매칭 프로세스. 큰 번호를 왼쪽에, 단계 설명을 오른쪽에 둔 목록.
// 문구는 예전 ProcessSection 그대로다.

const STEPS = {
  client: [
    { title: "견적 요청", d: "서비스 유형을 선택하고 프로젝트 정보를 입력하세요. 4단계 간편 양식으로 5분이면 완료됩니다." },
    { title: "견적 비교", d: "파트너사들이 제출한 견적서를 금액, 일정, 업무범위별로 한눈에 비교하세요." },
    { title: "1차 선정", d: "마음에 드는 곳을 최대 3곳까지 추려보세요. 조건을 보완한 견적을 다시 받을 수 있습니다." },
    { title: "최종 매칭", d: "한 곳을 확정하면 그때 상호 연락처가 공개됩니다. 바로 업무 협의를 시작하세요." },
  ],
  partner: [
    { title: "의뢰 확인", d: "등록한 카테고리에 맞는 의뢰가 자동으로 도착합니다. 프로젝트 상세 내용을 확인하세요." },
    { title: "견적 제출", d: "업무범위, 금액, 일정을 포함한 견적서를 작성하여 제출합니다." },
    { title: "1차 선정", d: "의뢰사가 견적을 검토합니다. 1차 선정되면 조건을 보완해 다시 제출할 수 있습니다." },
    { title: "최종 매칭", d: "의뢰사가 최종 확정하면 그때 상호 연락처가 공개됩니다. 바로 업무를 시작하세요." },
  ],
};

export default function ProcessList() {
  const [tab, setTab] = useState<"client" | "partner">("client");

  return (
    <section id="process" className="bg-white py-24 sm:py-32">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-6 lg:grid-cols-[1fr_1.4fr] lg:gap-20 lg:px-8">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 className="text-4xl font-extrabold tracking-[-0.035em] text-[#0b1020] sm:text-6xl">
            매칭
            <br />
            프로세스
          </h2>
          <p className="mt-5 text-base text-[#3b4256]">간단한 4단계로 최적의 파트너를 만나보세요.</p>
          <div className="mt-8 inline-flex rounded-full bg-[#f4f6fa] p-1.5">
            {(["client", "partner"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-full px-6 py-2 text-sm font-semibold transition-colors ${
                  tab === t ? "bg-[#0b1020] text-white" : "text-[#6b7287] hover:text-[#0b1020]"
                }`}
              >
                {t === "client" ? "의뢰사" : "파트너사"}
              </button>
            ))}
          </div>
        </div>

        <ol>
          {STEPS[tab].map((s, i) => (
            <li key={s.title} className="grid grid-cols-[4.5rem_1fr] items-baseline gap-4 border-t border-[#e6e9f0] py-8 last:border-b sm:grid-cols-[7rem_1fr] sm:gap-8">
              <span className="text-5xl font-light tabular-nums tracking-tight text-primary sm:text-7xl">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div>
                <h3 className="text-xl font-bold tracking-tight text-[#0b1020] sm:text-2xl">{s.title}</h3>
                <p className="mt-2 break-keep text-[15px] leading-relaxed text-[#3b4256]">{s.d}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
