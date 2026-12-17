"use client";

import { useCallback, useEffect, useState } from "react";
import {
  HOTDEAL_STATUS, acceptHotdealApplication, canPostHotdeal, closeHotdeal, declineHotdealApplication, kstDay,
  listMyHotdeals, saveHotdeal, type HotdealInput, type MyHotdeal,
} from "@/lib/data/hotdeals";
import { loadFailed, userMessage } from "@/lib/errorMessage";
import { confirmDialog } from "@/components/ui/Confirm";
import { toast } from "@/components/ui/Toast";
import HotdealContact from "./HotdealContact";
import HotdealSummary from "./HotdealSummary";

type Form = Omit<HotdealInput, "listPrice" | "dealPrice"> & { listPrice: string; dealPrice: string };
const EMPTY: Form = {
  id: null, title: "", eventDate: "", startTime: "", endTime: "",
  listPrice: "", dealPrice: "", includes: "", note: "", applyBy: "",
};
const input =
  "mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary";
const label = "block text-sm font-medium text-foreground";
const digits = (s: string) => s.replace(/\D/g, "").slice(0, 12);
const comma = (s: string) => (s ? Number(s).toLocaleString("ko-KR") : "");

export default function PartnerHotdeals() {
  const [deals, setDeals] = useState<MyHotdeal[] | null>(null);
  const [canPost, setCanPost] = useState(false);
  const [failed, setFailed] = useState("");
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [ok, list] = await Promise.all([canPostHotdeal(), listMyHotdeals()]);
      setCanPost(ok);
      setDeals(list);
      setFailed("");
    } catch (err) {
      setFailed(loadFailed(err, "웨비나 핫딜 목록"));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (work: () => Promise<void>, done: string, fallback: string): Promise<boolean> => {
    setBusy(true);
    let ok = true;
    try {
      await work();
      toast(done);
    } catch (err) {
      ok = false;
      toast(userMessage(err, fallback, "웨비나 핫딜 관리"), "error");
    }
    await load();
    setBusy(false);
    return ok;
  };

  const set = (patch: Partial<Form>) => setForm((f) => (f ? { ...f, ...patch } : f));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const listPrice = Number(form.listPrice);
    const dealPrice = Number(form.dealPrice);
    if (dealPrice <= 0 || dealPrice >= listPrice) { toast("핫딜가는 정상가보다 낮아야 합니다.", "error"); return; }
    if (form.endTime <= form.startTime) { toast("끝나는 시간이 시작 시간보다 늦어야 합니다.", "error"); return; }
    const ok = await run(() => saveHotdeal({ ...form, listPrice, dealPrice }),
      "승인을 요청했습니다. 운영자가 확인하면 의뢰사에 공개됩니다.", "저장하지 못했습니다. 다시 시도해주세요.");
    if (ok) setForm(null);
  };

  const edit = (d: MyHotdeal) => {
    setForm({
      id: d.id, title: d.title, eventDate: d.event_date, startTime: d.start_time.slice(0, 5), endTime: d.end_time.slice(0, 5),
      listPrice: String(d.list_price), dealPrice: String(d.deal_price), includes: d.includes, note: d.note ?? "", applyBy: d.apply_by,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const close = async (d: MyHotdeal) => {
    if (!(await confirmDialog("이 핫딜을 내리시겠습니까?\n들어온 신청은 모두 거절 처리됩니다.", { confirmLabel: "내리기", danger: true }))) return;
    await run(() => closeHotdeal(d.id), "핫딜을 내렸습니다.", "내리지 못했습니다. 다시 시도해주세요.");
  };
  const accept = async (d: MyHotdeal, id: string) => {
    if (!(await confirmDialog("이 신청을 수락하시겠습니까?\n서로의 회사명과 연락처가 공개되고, 다른 신청은 거절됩니다. 되돌릴 수 없습니다.", { confirmLabel: "수락하기" }))) return;
    await run(() => acceptHotdealApplication(d.id, id), "매칭되었습니다. 의뢰사 연락처를 확인하세요.", "수락하지 못했습니다. 다시 시도해주세요.");
  };
  const decline = async (id: string) => {
    if (!(await confirmDialog("이 신청을 거절하시겠습니까?", { confirmLabel: "거절하기", danger: true }))) return;
    await run(() => declineHotdealApplication(id), "신청을 거절했습니다.", "거절하지 못했습니다. 다시 시도해주세요.");
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">웨비나 핫딜</h1>
          <p className="mt-1 break-keep text-sm text-foreground/60">
            비어 있는 웨비나 일정을 할인가로 의뢰사에 제안하세요. 운영자 승인 후 공개됩니다.
          </p>
        </div>
        {canPost && !form && (
          <button type="button" onClick={() => setForm(EMPTY)}
            className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark">핫딜 올리기</button>
        )}
      </div>

      {form && (
        <form onSubmit={submit} className="mt-6 space-y-5 rounded-2xl border border-border bg-background p-5 sm:p-6">
          <h2 className="text-lg font-bold text-foreground">{form.id ? "핫딜 수정" : "핫딜 올리기"}</h2>
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            매칭 전 의뢰사에게 공개됩니다. 회사명과 연락처는 적지 마세요.
          </p>
          <label className={label}>제목 *
            <input required maxLength={80} value={form.title} onChange={(e) => set({ title: e.target.value })} className={input} />
          </label>
          <div className="grid gap-5 sm:grid-cols-3">
            <label className={label}>웨비나 날짜 *
              <input required type="date" min={kstDay(1)} value={form.eventDate} onChange={(e) => set({ eventDate: e.target.value })} className={input} />
            </label>
            <label className={label}>시작 시간 *
              <input required type="time" value={form.startTime} onChange={(e) => set({ startTime: e.target.value })} className={input} />
            </label>
            <label className={label}>끝나는 시간 *
              <input required type="time" value={form.endTime} onChange={(e) => set({ endTime: e.target.value })} className={input} />
            </label>
            <label className={label}>정상가 (원) *
              <input required inputMode="numeric" value={comma(form.listPrice)} onChange={(e) => set({ listPrice: digits(e.target.value) })} className={input} />
            </label>
            <label className={label}>핫딜가 (원) *
              <input required inputMode="numeric" value={comma(form.dealPrice)} onChange={(e) => set({ dealPrice: digits(e.target.value) })} className={input} />
            </label>
            <label className={label}>신청 마감일 *
              <input required type="date" min={kstDay()} max={form.eventDate || undefined} value={form.applyBy} onChange={(e) => set({ applyBy: e.target.value })} className={input} />
            </label>
          </div>
          <label className={label}>포함 내용 *
            <textarea required rows={3} maxLength={1000} placeholder="예: 플랫폼, 실시간 송출, 녹화본" value={form.includes}
              onChange={(e) => set({ includes: e.target.value })} className={input} />
          </label>
          <label className={label}>참고 사항
            <textarea rows={2} maxLength={1000} value={form.note} onChange={(e) => set({ note: e.target.value })} className={input} />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setForm(null)} className="rounded-lg border border-border px-4 py-2.5 text-sm text-foreground/70 hover:bg-muted">닫기</button>
            <button type="submit" disabled={busy} className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50">
              {busy ? "저장 중..." : "승인 요청"}
            </button>
          </div>
        </form>
      )}

      {failed ? (
        <p className="mt-10 text-center text-sm text-red-600">{failed}</p>
      ) : !deals ? (
        <p className="mt-10 text-center text-sm text-foreground/50">불러오는 중...</p>
      ) : deals.length === 0 ? (
        !form && (
          <div className="mt-8 rounded-2xl border border-dashed border-border bg-background p-10 text-center text-sm text-foreground/60">
            {canPost ? "아직 올린 핫딜이 없습니다." : "「마케팅 대행」 분야로 등록한 파트너사만 핫딜을 올릴 수 있습니다."}
          </div>
        )
      ) : (
        <div className="mt-6 space-y-4">
          {deals.map((d) => {
            const st = HOTDEAL_STATUS[d.status];
            const waiting = d.applications.filter((a) => a.status === "applied");
            const live = d.status === "review" || d.status === "open" || d.status === "rejected";
            return (
              <article key={d.id} className="rounded-2xl border border-border bg-background p-5 sm:p-6">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${st.cls}`}>{st.label}</span>
                  {live && (
                    <div className="flex gap-1 text-sm text-foreground/60">
                      {canPost && waiting.length === 0 && (
                        <button type="button" disabled={busy} onClick={() => edit(d)} className="rounded-md px-2 py-1 hover:bg-muted hover:text-primary">수정</button>
                      )}
                      <button type="button" disabled={busy} onClick={() => close(d)} className="rounded-md px-2 py-1 hover:bg-muted hover:text-red-600">내리기</button>
                    </div>
                  )}
                </div>
                <HotdealSummary deal={d} />
                {d.status === "rejected" && d.reject_reason && (
                  <p className="mt-4 whitespace-pre-line rounded-lg bg-red-50 p-3 text-sm text-red-700">반려 사유: {d.reject_reason}</p>
                )}
                {d.status === "open" && (
                  <div className="mt-5 border-t border-border pt-4">
                    <p className="text-sm font-semibold text-foreground">들어온 신청 {waiting.length}건</p>
                    {waiting.map((a) => (
                      <div key={a.id} className="mt-3 rounded-lg bg-muted p-4">
                        <p className="text-xs text-foreground/60">{new Date(a.created_at).toLocaleString("ko-KR")} · 회사명은 수락 후 공개</p>
                        <p className="mt-1.5 whitespace-pre-line break-words text-sm text-foreground/80">{a.message}</p>
                        <div className="mt-3 flex gap-2">
                          <button type="button" disabled={busy} onClick={() => accept(d, a.id)}
                            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50">수락</button>
                          <button type="button" disabled={busy} onClick={() => decline(a.id)}
                            className="rounded-lg border border-border bg-background px-4 py-2 text-sm text-foreground/70 hover:text-red-600 disabled:opacity-50">거절</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {d.status === "matched" && <HotdealContact dealId={d.id} label="의뢰사" />}
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
