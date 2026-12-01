"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import CompanyLogo from "@/components/CompanyLogo";
import { ChoiceChips } from "@/components/request/Choice";
import { listPartnerPages, type PartnerPageSummary } from "@/lib/data/partnerPages";
import { loadFailed } from "@/lib/errorMessage";
import { toast } from "@/components/ui/Toast";

// 파트너사 둘러보기(53단계).
//
// 의뢰사가 견적을 받기 전에 어떤 회사들이 있는지 보는 곳이다. 파트너사가
// 공개를 신청하고 운영자가 확인한 곳만 나온다. 연락처는 없다 — 최종 매칭
// 전 비공개 규칙이 그대로다. 관심이 가면 의뢰를 올려 견적을 받는다.
//
// 파트너사 회원에게는 목록을 보여주지 않는다. 경쟁사의 역량·실적을 그대로
// 보게 되기 때문이다. 대신 자기 회사 페이지로 안내한다.

const CATEGORIES = [
  "CRO", "CMO/CDMO", "SMO", "RA/인허가", "기업보험", "소모품 공급", "원료·첨가제 공급", "마케팅 대행",
];

export default function PartnersPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<PartnerPageSummary[] | null>(null);
  const [category, setCategory] = useState<string>("전체");
  const [q, setQ] = useState("");

  const canBrowse = !!user?.roles?.includes("client");

  useEffect(() => {
    if (isLoading) return;
    if (!user) { router.push("/login"); return; }
    if (!canBrowse) { setItems([]); return; }
    listPartnerPages()
      .then(setItems)
      .catch((err) => { console.error(err); toast(loadFailed(err, "파트너사 목록"), "error"); setItems([]); });
  }, [isLoading, user, canBrowse, router]);

  const shown = useMemo(() => {
    const words = q.trim().toLowerCase();
    return (items ?? []).filter((p) =>
      (category === "전체" || p.categories.includes(category)) &&
      (!words || [p.name, p.intro, ...p.therapeuticAreas, ...p.certifications].join(" ").toLowerCase().includes(words)),
    );
  }, [items, category, q]);

  if (isLoading || !user) {
    return <div className="flex min-h-screen items-center justify-center text-foreground/50">불러오는 중...</div>;
  }

  if (!canBrowse) {
    return (
      <div className="min-h-screen bg-muted py-16">
        <div className="mx-auto max-w-xl rounded-2xl border border-border bg-background p-8 text-center">
          <h1 className="text-lg font-bold text-foreground">파트너사 둘러보기는 의뢰사 회원만 볼 수 있습니다</h1>
          <p className="mt-2 text-sm leading-relaxed text-foreground/60">
            파트너사끼리는 서로의 역량과 실적을 볼 수 없습니다.
            우리 회사 페이지가 의뢰사에게 어떻게 보이는지는 미리 볼 수 있습니다.
          </p>
          {user.companyId && (
            <Link href={`/partners/${user.companyId}`}
              className="mt-6 inline-block rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark">
              우리 회사 페이지 보기
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted py-8">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <h1 className="text-2xl font-bold text-foreground">파트너사 둘러보기</h1>
        <p className="mt-1 text-sm text-foreground/50">
          손잡다매칭에 등록된 파트너사입니다. 운영자가 내용을 확인한 곳만 보입니다.
          연락처는 최종 매칭 후에 공개됩니다.
        </p>

        <div className="mt-6 space-y-3">
          <ChoiceChips
            options={["전체", ...CATEGORIES]}
            isSelected={(v) => v === category}
            onPick={setCategory}
          />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="회사명, 질환영역, 인증으로 찾기"
            className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary sm:max-w-sm" />
        </div>

        {items === null ? (
          <p className="mt-10 text-center text-sm text-foreground/50">불러오는 중...</p>
        ) : shown.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-border bg-background p-10 text-center">
            <p className="text-sm text-foreground/60">
              {items.length === 0 ? "아직 공개된 파트너사가 없습니다." : "조건에 맞는 파트너사가 없습니다."}
            </p>
            <Link href="/request/new" className="mt-4 inline-block text-sm font-semibold text-primary hover:underline">
              의뢰를 올리고 견적 받기 →
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((p) => {
              const tags = [...p.therapeuticAreas.slice(0, 3), ...p.certifications.slice(0, 2)];
              return (
                <Link key={p.companyId} href={`/partners/${p.companyId}`}
                  className="flex flex-col rounded-2xl border border-border bg-background p-5 transition-shadow hover:shadow-card-hover">
                  <div className="flex items-center gap-3">
                    <CompanyLogo path={p.logoPath} name={p.name} size={48} />
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold text-foreground">{p.name}</p>
                      <p className="truncate text-xs text-primary">{p.categories.join(" · ")}</p>
                    </div>
                  </div>
                  {p.intro && <p className="mt-3 line-clamp-2 break-keep text-sm text-foreground/80">{p.intro}</p>}
                  {tags.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1">
                      {tags.map((t) => <span key={t} className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-foreground/60">{t}</span>)}
                    </div>
                  )}
                  <div className="mt-auto flex gap-4 pt-4 text-xs text-foreground/50">
                    {p.employees !== null && <span>직원 {p.employees.toLocaleString()}명</span>}
                    {p.annualProjects !== null && <span>연간 {p.annualProjects}건</span>}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
