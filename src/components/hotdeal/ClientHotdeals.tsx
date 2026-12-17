"use client";

import { useCallback, useEffect, useState } from "react";
import { applyHotdeal, canBrowseHotdeal, listHotdeals, withdrawHotdeal, type Hotdeal } from "@/lib/data/hotdeals";
import { loadFailed, userMessage } from "@/lib/errorMessage";
import { confirmDialog } from "@/components/ui/Confirm";
import { promptDialog } from "@/components/ui/Prompt";
import { toast } from "@/components/ui/Toast";
import HotdealContact from "./HotdealContact";
import HotdealSummary from "./HotdealSummary";

export default function ClientHotdeals() {
  const [deals, setDeals] = useState<Hotdeal[] | null>(null);
  const [allowed, setAllowed] = useState(true);
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [ok, list] = await Promise.all([canBrowseHotdeal(), listHotdeals()]);
      setAllowed(ok);
      setDeals(list);
      setFailed("");
    } catch (err) {
      setFailed(loadFailed(err, "웨비나 핫딜 목록"));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (id: string, work: () => Promise<void>, done: string, fallback: string) => {
    setBusy(id);
    try {
      await work();
      toast(done);
    } catch (err) {
      toast(userMessage(err, fallback, "웨비나 핫딜 신청"), "error");
    }
    await load();
    setBusy(null);
  };

  const apply = async (d: Hotdeal) => {
    const message = await promptDialog(
      "웨비나 주제, 예상 참석 인원 등 필요한 내용을 적어주세요.\n수락 전 파트너사에게 공개되므로 회사명·제품 브랜드명은 적지 마세요.",
      { multiline: true, required: true, maxLength: 1000, confirmLabel: "신청하기" },
    );
    if (message === null) return;
    await run(d.id, () => applyHotdeal(d.id, message),
      "신청했습니다. 파트너사가 수락하면 알려드립니다.", "신청하지 못했습니다. 다시 시도해주세요.");
  };

  const withdraw = async (d: Hotdeal) => {
    if (!(await confirmDialog("신청을 취소하시겠습니까?", { confirmLabel: "신청 취소", cancelLabel: "닫기", danger: true }))) return;
    await run(d.id, () => withdrawHotdeal(d.id), "신청을 취소했습니다.", "취소하지 못했습니다. 다시 시도해주세요.");
  };

  return (
    <>
      <h1 className="text-2xl font-bold text-foreground">웨비나 핫딜</h1>
      <p className="mt-1 break-keep text-sm text-foreground/60">
        파트너사의 비어 있는 웨비나 일정을 할인가로 만나보세요. 파트너사가 신청을 수락하면 서로의 회사명과 연락처가 공개됩니다.
      </p>
      {failed ? (
        <p className="mt-10 text-center text-sm text-red-600">{failed}</p>
      ) : !deals ? (
        <p className="mt-10 text-center text-sm text-foreground/50">불러오는 중...</p>
      ) : deals.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-border bg-background p-10 text-center text-sm text-foreground/60">
          {allowed
            ? "지금 신청할 수 있는 핫딜이 없습니다."
            : "마케팅 대행 파트너사로 등록된 회사는 다른 파트너사의 핫딜을 볼 수 없습니다."}
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {deals.map((d) => (
            <article key={d.id} className="flex flex-col rounded-2xl border border-border bg-background p-5 sm:p-6">
              <HotdealSummary deal={d} />
              <div className="mt-auto pt-5">
                {d.my_status === "accepted" ? (
                  <HotdealContact dealId={d.id} label="파트너사" />
                ) : d.my_status === "declined" ? (
                  <p className="rounded-lg bg-muted py-3 text-center text-sm text-foreground/60">성사되지 않은 신청입니다</p>
                ) : d.my_status === "applied" ? (
                  <div className="flex items-center justify-between gap-3 rounded-lg bg-primary/5 px-4 py-2.5 text-sm">
                    <span className="font-semibold text-primary">파트너사 확인 중</span>
                    <button type="button" disabled={busy === d.id} onClick={() => withdraw(d)}
                      className="rounded-md px-2 py-1 text-foreground/60 hover:bg-background hover:text-red-600 disabled:opacity-50">신청 취소</button>
                  </div>
                ) : (
                  <button type="button" disabled={busy === d.id || !d.can_apply} onClick={() => apply(d)}
                    className="w-full rounded-lg bg-primary py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-dark disabled:opacity-50">
                    {busy === d.id ? "처리 중..." : "신청하기"}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
