import { createClient } from "@/lib/supabase/client";

// 웨비나 핫딜(58단계). 파트너사가 빈 일정을 할인가로 올리고 의뢰사가
// 신청한다. 표는 잠겨 있고 전부 함수로만 드나든다. 매칭 전에는 어느 쪽에도
// 상대 회사명이 오지 않는다.

export type HotdealStatus = "review" | "open" | "rejected" | "matched" | "closed";
export type ApplicationStatus = "applied" | "accepted" | "declined";

type Base = {
  id: string;
  title: string;
  event_date: string;
  start_time: string;
  end_time: string;
  list_price: number;
  deal_price: number;
  includes: string;
  note: string | null;
  apply_by: string;
};

export type Hotdeal = Base & { can_apply: boolean; my_status: ApplicationStatus | null };

export type MyHotdeal = Base & {
  status: HotdealStatus;
  reject_reason: string | null;
  applications: { id: string; message: string; status: ApplicationStatus; created_at: string }[];
};

export type AdminHotdeal = Base & {
  status: HotdealStatus;
  reject_reason: string | null;
  company_name: string;
  applied_count: number;
  matched_company: string | null;
};

export type HotdealContactInfo = { company_name: string; contact_name: string; email: string; phone: string | null };

export type HotdealInput = {
  id: string | null;
  title: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  listPrice: number;
  dealPrice: number;
  includes: string;
  note: string;
  applyBy: string;
};

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await createClient().rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

// 메일은 부가 알림이다. 앱 안 알림은 DB가 이미 남겼으므로 실패해도 넘어간다.
async function mail(body: Record<string, string>) {
  try {
    await fetch("/api/notify/hotdeal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    /* 넘어간다 */
  }
}

export const listHotdeals = () => call<Hotdeal[]>("list_webinar_deals");
// 메인 전광판. 비회원도 보므로 가격이 없다(59단계).
export type PublicHotdeal = Pick<Base, "id" | "title" | "event_date" | "start_time" | "end_time" | "includes" | "apply_by">;
export async function listPublicHotdeals(): Promise<PublicHotdeal[]> {
  const { data, error } = await createClient().rpc("public_webinar_deals");
  // 59단계 SQL을 돌리기 전에는 함수가 없다. 그동안은 예시가 나온다.
  if (error?.code === "PGRST202") return [];
  if (error) throw new Error(error.message);
  return (data ?? []) as PublicHotdeal[];
}
export const listMyHotdeals = () => call<MyHotdeal[]>("my_webinar_deals");
export const canPostHotdeal = () => call<boolean>("can_post_hotdeal");
export const canBrowseHotdeal = () => call<boolean>("can_browse_hotdeal");

export async function saveHotdeal(d: HotdealInput): Promise<void> {
  await call<string>("save_webinar_deal", {
    p_id: d.id, p_title: d.title, p_event_date: d.eventDate, p_start: d.startTime, p_end: d.endTime,
    p_list_price: d.listPrice, p_deal_price: d.dealPrice, p_includes: d.includes, p_note: d.note, p_apply_by: d.applyBy,
  });
}
export const closeHotdeal = (id: string) => call<void>("close_webinar_deal", { p_id: id });

export async function applyHotdeal(id: string, message: string): Promise<void> {
  await call<void>("apply_webinar_deal", { p_deal_id: id, p_message: message });
  await mail({ event: "applied", dealId: id });
}
export const withdrawHotdeal = (id: string) => call<void>("withdraw_webinar_application", { p_deal_id: id });

export async function acceptHotdealApplication(dealId: string, applicationId: string): Promise<void> {
  await call<void>("accept_webinar_application", { p_application_id: applicationId });
  await mail({ event: "accepted", dealId });
}
export const declineHotdealApplication = (applicationId: string) =>
  call<void>("decline_webinar_application", { p_application_id: applicationId });

export const getHotdealContact = (id: string) =>
  call<HotdealContactInfo | null>("get_webinar_deal_contacts", { p_deal_id: id });

export const adminListHotdeals = () => call<AdminHotdeal[]>("admin_list_webinar_deals");
export const adminReviewHotdeal = (id: string, approve: boolean, reason?: string) =>
  call<void>("admin_review_webinar_deal", { p_id: id, p_approve: approve, p_reason: reason ?? null });

// ── 표시 ────────────────────────────────────────────────────

export const HOTDEAL_STATUS: Record<HotdealStatus, { label: string; cls: string }> = {
  review: { label: "승인 대기", cls: "bg-amber-100 text-amber-800" },
  open: { label: "공개 중", cls: "bg-emerald-100 text-emerald-800" },
  rejected: { label: "반려", cls: "bg-red-100 text-red-700" },
  matched: { label: "매칭 완료", cls: "bg-blue-100 text-blue-800" },
  closed: { label: "내림", cls: "bg-gray-100 text-gray-600" },
};

export const won = (n: number) => `${Number(n).toLocaleString("ko-KR")}원`;
export const discountRate = (d: { list_price: number; deal_price: number }) =>
  Math.floor((1 - d.deal_price / d.list_price) * 100);
export function dateLabel(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return `${m}월 ${d}일 (${"일월화수목금토"[new Date(y, m - 1, d).getDay()]})`;
}
export const timeLabel = (d: { start_time: string; end_time: string }) =>
  `${d.start_time.slice(0, 5)} ~ ${d.end_time.slice(0, 5)}`;

// 한국 날짜로 오늘에서 며칠 뒤인지.
export function kstDay(offset = 0): string {
  return new Date(Date.now() + 9 * 3600_000 + offset * 86400_000).toISOString().slice(0, 10);
}

// 신청 마감까지 남은 날. 오늘이 마감이면 「오늘 마감」.
export function ddayLabel(applyBy: string): string {
  const n = Math.round((Date.parse(applyBy) - Date.parse(kstDay())) / 86400_000);
  return n <= 0 ? "오늘 마감" : `신청 마감 D-${n}`;
}
