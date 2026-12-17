"use client";

import { useState } from "react";

// 매칭 프로세스. 네 단계를 가로로 나란히 둔다.
// 문구는 예전 ProcessSection 그대로다.

const STEPS = {
  client: [
    { title: "견적 요청", d: "서비스 유형을 선택하고 프로젝트 정보를 입력하세요. 4단계 간편 양식으로 5분이면 완료됩니다." },
    { title: "견적 비교", d: "파트너사들이 제출한 견적서를 금액, 일정, 업무범위별로 한눈에 비교하세요." },
    { title: "1차 선정", d: "마음에 드는 곳을 최대 5곳까지 추려보세요. 조건을 보완한 견적을 다시 받을 수 있습니다." },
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
    <section id="process" className="bg-white py-14 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-3xl font-extrabold tracking-[-0.035em] text-[#0b1020] sm:text-5xl">매칭 프로세스</h2>
            <p className="mt-2 text-[15px] sm:mt-3 sm:text-base text-[#3b4256]">간단한 4단계로 최적의 파트너를 만나보세요.</p>
          </div>
          <div className="grid grid-cols-2 rounded-full bg-[#f4f6fa] p-1.5 sm:inline-flex">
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

        <ol className="mt-7 grid gap-x-8 gap-y-5 sm:mt-12 sm:gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS[tab].map((s, i) => (
            <li key={s.title} className="grid grid-cols-[2.75rem_1fr] border-t border-[#e6e9f0] pt-5 first:border-primary sm:block sm:border-t-2">
              <span className="row-span-2 text-3xl font-light leading-none tabular-nums tracking-tight text-primary sm:text-5xl sm:leading-none">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="text-lg font-bold leading-tight sm:mt-4 sm:text-xl tracking-tight text-[#0b1020]">{s.title}</h3>
              <p className="mt-1.5 break-keep sm:mt-2 text-[15px] leading-relaxed text-[#3b4256]">{s.d}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
