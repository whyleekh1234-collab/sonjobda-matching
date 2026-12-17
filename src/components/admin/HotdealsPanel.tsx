"use client";

import { useCallback, useEffect, useState } from "react";
import { HOTDEAL_STATUS, adminListHotdeals, adminReviewHotdeal, type AdminHotdeal } from "@/lib/data/hotdeals";
import { userMessage } from "@/lib/errorMessage";
import { confirmDialog } from "@/components/ui/Confirm";
import { promptDialog } from "@/components/ui/Prompt";
import { toast } from "@/components/ui/Toast";
import HotdealSummary from "@/components/hotdeal/HotdealSummary";

// 웨비나 핫딜 승인(58단계). 승인 대기가 맨 위에 온다.
export default function HotdealsPanel({ onChanged }: { onChanged?: () => void }) {
  const [deals, setDeals] = useState<AdminHotdeal[] | null>(null);
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setDeals(await adminListHotdeals());
      setFailed("");
    } catch (err) {
      setFailed(userMessage(err, "핫딜 목록을 불러오지 못했습니다."));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const review = async (d: AdminHotdeal, approve: boolean) => {
    let reason: string | undefined;
    if (approve) {
      if (!(await confirmDialog(`"${d.title}" 핫딜을 의뢰사에 공개하시겠습니까?`, { confirmLabel: "승인" }))) return;
    } else {
      const r = await promptDialog("반려 사유를 적어주세요. 파트너사에게 전달됩니다.",
        { multiline: true, required: true, maxLength: 500, confirmLabel: "반려" });
      if (r === null) return;
      reason = r;
    }
    setBusy(true);
    try {
      await adminReviewHotdeal(d.id, approve, reason);
      toast(approve ? "승인했습니다." : "반려했습니다.");
    } catch (err) {
      toast(userMessage(err, "처리하지 못했습니다. 다시 시도해주세요.", "핫딜 승인"), "error");
    }
    await load();
    onChanged?.();
    setBusy(false);
  };

  return (
    <div className="mt-6">
      <h3 className="text-lg font-semibold text-foreground">웨비나 핫딜</h3>
      <p className="mt-1 text-sm text-foreground/60">제목·포함 내용에 회사명이나 연락처가 적혀 있지 않은지 확인한 뒤 승인해주세요.</p>
      {failed ? (
        <p className="mt-8 text-center text-sm text-red-600">{failed}</p>
      ) : !deals ? (
        <p className="mt-8 text-center text-sm text-foreground/50">불러오는 중...</p>
      ) : deals.length === 0 ? (
        <p className="mt-8 rounded-xl border border-dashed border-border bg-background p-10 text-center text-sm text-foreground/60">올라온 핫딜이 없습니다.</p>
      ) : (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {deals.map((d) => (
            <article key={d.id} className="rounded-xl border border-border bg-background p-5">
              <div className="mb-3 flex items-center justify-between gap-3 text-sm">
                <span className="font-semibold text-foreground">{d.company_name}</span>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${HOTDEAL_STATUS[d.status].cls}`}>{HOTDEAL_STATUS[d.status].label}</span>
              </div>
              <HotdealSummary deal={d} />
              <p className="mt-3 text-sm text-foreground/70">신청 {d.applied_count}건{d.matched_company ? ` · 매칭: ${d.matched_company}` : ""}</p>
              {d.reject_reason && <p className="mt-2 text-sm text-red-700">반려 사유: {d.reject_reason}</p>}
              {d.status === "review" && (
                <div className="mt-4 flex gap-2">
                  <button type="button" disabled={busy} onClick={() => review(d, true)}
                    className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50">승인</button>
                  <button type="button" disabled={busy} onClick={() => review(d, false)}
                    className="rounded-lg border border-border px-4 py-2 text-sm text-foreground/70 hover:text-red-600 disabled:opacity-50">반려</button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
