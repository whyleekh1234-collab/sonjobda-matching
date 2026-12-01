"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import CompanyLogo from "@/components/CompanyLogo";
import { EXTRA_FIELDS } from "@/lib/data/partnerProfiles";
import { getPartnerPage, type PartnerPage } from "@/lib/data/partnerPages";

// 파트너사 한 곳의 홍보 페이지(53단계).
//
// 볼 수 있는 사람은 DB 함수가 정한다. 공개된 곳은 의뢰사 회원과 운영자가,
// 자기 회사 페이지는 공개 전에도 그 회사 회원이 미리 본다. 그 밖이면
// 함수가 빈 결과를 줘서 「볼 수 없는 페이지」가 뜬다.
//
// 연락처·담당자·회사소개서는 없다. 소개서는 지금처럼 견적을 받은 뒤에 연다.

export default function PartnerDetailPage() {
  const { companyId } = useParams<{ companyId: string }>();
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [page, setPage] = useState<PartnerPage | null | undefined>(undefined);

  useEffect(() => {
    if (isLoading) return;
    if (!user) { router.push("/login"); return; }
    getPartnerPage(companyId).then(setPage).catch(() => setPage(null));
  }, [isLoading, user, companyId, router]);

  if (isLoading || !user || page === undefined) {
    return <div className="flex min-h-screen items-center justify-center text-foreground/50">불러오는 중...</div>;
  }

  // 자기 회사인데 비어 있으면 회사 역량을 아직 한 번도 저장하지 않은 것이다.
  if (page === null && user.companyId === companyId) {
    return (
      <div className="min-h-screen bg-muted py-16">
        <div className="mx-auto max-w-xl rounded-2xl border border-border bg-background p-8 text-center">
          <h1 className="text-lg font-bold text-foreground">아직 회사 역량을 작성하지 않았습니다</h1>
          <p className="mt-2 text-sm text-foreground/60">마이페이지 「홍보 페이지」에서 회사 역량을 작성하면 이 페이지에 그대로 보입니다.</p>
          <Link href="/mypage?tab=promo" className="mt-6 inline-block rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark">마이페이지로</Link>
        </div>
      </div>
    );
  }

  if (page === null) {
    return (
      <div className="min-h-screen bg-muted py-16">
        <div className="mx-auto max-w-xl rounded-2xl border border-border bg-background p-8 text-center">
          <h1 className="text-lg font-bold text-foreground">볼 수 없는 페이지입니다</h1>
          <p className="mt-2 text-sm text-foreground/60">공개되지 않았거나, 볼 수 있는 권한이 없습니다.</p>
          <Link href="/partners" className="mt-6 inline-block text-sm font-semibold text-primary hover:underline">파트너사 둘러보기로</Link>
        </div>
      </div>
    );
  }

  const p = page.profile;
  const mine = user.companyId === page.companyId;
  const status = page.live ? null
    : !page.publicRequested ? "공개 신청 전이라 의뢰사에게 보이지 않습니다. 마이페이지 「홍보 페이지」에서 공개를 신청하세요."
    : !p.verifiedAt ? "운영자 확인을 기다리고 있습니다. 확인되면 의뢰사에게 보입니다."
    : "지금은 의뢰사에게 보이지 않습니다.";

  const stats: [string, string][] = ([
    ["직원 수", p.employees !== null ? `${p.employees.toLocaleString()}명` : ""],
    ["연간 수행 과제", p.annualProjects !== null ? `${p.annualProjects}건` : ""],
    ["보유 인증", p.certifications.join(", ")],
  ] as [string, string][]).filter(([, v]) => v);

  return (
    <div className="min-h-screen bg-muted py-8">
      <div className="mx-auto max-w-3xl space-y-4 px-4 sm:px-6">
        {mine && (
          <div className={`rounded-xl border px-4 py-3 text-sm ${page.live ? "border-green-200 bg-green-50 text-green-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
            {page.live ? "우리 회사 페이지가 의뢰사에게 공개되어 있습니다. 아래는 의뢰사에게 보이는 모습입니다." : `미리보기 · ${status}`}
          </div>
        )}
        {!mine && !user.isPlatformAdmin && (
          <Link href="/partners" className="inline-block text-sm text-foreground/60 hover:text-primary">← 파트너사 둘러보기</Link>
        )}

        <div className="rounded-2xl border border-border bg-background p-6 sm:p-8">
          <div className="flex items-start gap-4">
            <CompanyLogo path={page.logoPath} name={page.name} size={72} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="break-all text-2xl font-bold text-foreground">{page.name}</h1>
                {p.verifiedAt && <span className="rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-700">운영자 확인</span>}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {page.categories.map((c) => (
                  <span key={c} className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">{c}</span>
                ))}
              </div>
            </div>
          </div>
          {p.intro && <p className="mt-5 break-keep text-base font-medium leading-relaxed text-foreground">{p.intro}</p>}
          {stats.length > 0 && (
            <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-border pt-5 sm:grid-cols-3">
              {stats.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-foreground/50">{k}</dt>
                  <dd className="mt-0.5 break-keep text-sm font-semibold text-foreground">{v}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        {page.categories.map((cat) => {
          const rows = (EXTRA_FIELDS[cat] ?? []).map((f) => {
            const v = f.column ? p[f.column] : p.extra[f.key];
            return [f.label, Array.isArray(v) ? v.join(", ") : String(v ?? "")] as [string, string];
          }).filter(([, v]) => v);
          if (rows.length === 0) return null;
          return (
            <div key={cat} className="rounded-2xl border border-border bg-background p-6">
              <h2 className="text-sm font-semibold text-foreground">{cat} 역량</h2>
              <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {rows.map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-xs text-foreground/50">{k}</dt>
                    <dd className="mt-0.5 break-keep text-sm text-foreground">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          );
        })}

        {p.trackRecord && (
          <div className="rounded-2xl border border-border bg-background p-6">
            <h2 className="text-sm font-semibold text-foreground">대표 실적</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-foreground/80">{p.trackRecord}</p>
          </div>
        )}

        {/* 연락은 플랫폼 안에서. 의뢰를 올리면 해당 분야 파트너사에게 알림이 간다. */}
        {!mine && user.roles?.includes("client") && (
          <div className="rounded-2xl border border-primary/20 bg-primary/5 p-6 text-center">
            <p className="text-sm text-foreground/70">
              연락처는 최종 매칭 후에 공개됩니다. 의뢰를 올리면 이 분야 파트너사들이 견적을 보냅니다.
            </p>
            <Link href="/request/new" className="mt-4 inline-block rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark">
              의뢰 올리고 견적 받기
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
