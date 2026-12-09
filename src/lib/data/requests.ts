import { createClient } from "@/lib/supabase/client";
import type { MatchRequest, Quote, QuoteStatus, RequestStatus, TimelineItem } from "@/types/matching";

// DB의 requests/quotes/companies를 화면이 지금까지 써 온 MatchRequest 모양으로
// 되조립한다. 두 대시보드의 JSX가 "의뢰 안에 견적 배열이 들어 있는" 형태를
// 그대로 쓰고 있어서, 출처만 Supabase로 바꾸고 모양은 유지한다.
//
// 바뀐 의미가 하나 있다. 견적의 주인이 회원에서 회사로 바뀌었다.
// "내 견적"을 찾을 때 q.partnerId가 아니라 q.companyId를 user.companyId와
// 비교해야 한다.

// client_org_type은 phase30에서 더한 칸이다. 마이그레이션을 돌리기 전에
// 코드가 먼저 배포되면 그 칸을 찾다가 조회 전체가 실패한다. 한 번 실패해
// 보고 칸이 없는 것이 확인되면, 그 뒤로는 빼고 묻는다.
//
// 칸이 없는 동안에는 병원 표시가 안 보일 뿐 나머지는 그대로 돈다. 화면이
// 통째로 비는 것보다 낫다.
let hasOrgTypeColumn = true;

const REQUEST_SELECT = `
  id, request_code, match_code, company_id, created_by,
  title, category, description, budget, deadline, status, form_data, created_at,
  companies!requests_company_id_fkey(name, logo_path),
  quotes(
    id, quote_code, request_id, company_id, submitted_by,
    amount, duration, memo, timeline, details,
    attachment_path, attachment_name, status, shortlisted_at, created_at,
    companies!quotes_company_id_fkey(name, logo_path)
  )
`;

type QuoteRow = {
  id: string;
  quote_code: string | null;
  request_id: string;
  company_id: string;
  submitted_by: string | null;   // 담당자가 탈퇴하면 null. 견적 자체는 회사 것이라 남는다.
  amount: number | null;
  duration: string | null;
  memo: string | null;
  timeline: TimelineItem[] | null;
  details: Record<string, unknown> | null;
  attachment_path: string | null;
  attachment_name: string | null;
  status: QuoteStatus;
  shortlisted_at: string | null;
  created_at: string;
  companies: { name: string; logo_path: string | null } | null;
};

type RequestRow = {
  id: string;
  request_code: string | null;
  match_code: string | null;
  company_id: string;
  created_by: string | null;     // 담당자가 탈퇴하면 null. 의뢰 자체는 회사 것이라 남는다.
  title: string;
  category: string;
  description: string | null;
  budget: string | null;
  deadline: string | null;
  status: RequestStatus;
  form_data: Record<string, unknown> | null;
  // 의뢰사 회사 행은 매칭 전까지 RLS로 가려져 조인이 안 된다. 종류만
  // 의뢰 행에 복사해 두고 그것만 건너보낸다(phase30).
  client_org_type: string | null;
  created_at: string;
  companies: { name: string; logo_path: string | null } | null;
  quotes: QuoteRow[] | null;
};

// 화면은 금액을 "1,234,000" 같은 문자열로 다루고 DB는 숫자로 담는다.
function formatAmount(n: number | null): string {
  return n === null ? "" : n.toLocaleString("ko-KR");
}

export function parseAmount(s: string): number | null {
  const digits = (s ?? "").replace(/[^0-9]/g, "");
  return digits === "" ? null : Number(digits);
}

function toQuote(row: QuoteRow): Quote {
  const d = (row.details ?? {}) as Record<string, string | string[] | undefined>;
  const text = (k: string) => (typeof d[k] === "string" ? (d[k] as string) : undefined);
  return {
    id: row.id,
    ...(row.quote_code && { quoteCode: row.quote_code }),
    requestId: row.request_id,
    companyId: row.company_id,
    partnerId: row.submitted_by ?? "",
    partnerCompany: row.companies?.name ?? "",
    partnerLogo: row.companies?.logo_path ?? null,
    amount: formatAmount(row.amount),
    duration: row.duration ?? "",
    memo: row.memo ?? "",
    ...(row.timeline && { timeline: row.timeline }),
    ...(row.attachment_name && { attachmentName: row.attachment_name }),
    ...(row.attachment_path && { attachmentData: row.attachment_path }),
    subjectCount: text("subjectCount"),
    siteCountCapital: text("siteCountCapital"),
    siteCountLocal: text("siteCountLocal"),
    trialDuration: text("trialDuration"),
    perSubjectDuration: text("perSubjectDuration"),
    expectedCra: text("expectedCra"),
    monitoringPerSite: text("monitoringPerSite"),
    edcBrand: text("edcBrand"),
    ...(Array.isArray(d.partnerCategories) && { partnerCategories: d.partnerCategories }),
    status: row.status,
    shortlistedAt: row.shortlisted_at ?? null,
    createdAt: row.created_at,
  };
}

function toRequest(row: RequestRow): MatchRequest {
  return {
    id: row.id,
    ...(row.request_code && { requestCode: row.request_code }),
    ...(row.match_code && { matchCode: row.match_code }),
    clientId: row.created_by ?? "",
    clientCompanyId: row.company_id,
    clientCompany: row.companies?.name ?? "",
    clientLogo: row.companies?.logo_path ?? null,
    clientOrgType: row.client_org_type === "hospital" ? "hospital" : "company",
    title: row.title,
    category: row.category,
    description: row.description ?? "",
    budget: row.budget ?? "",
    deadline: row.deadline ?? "",
    status: row.status,
    createdAt: row.created_at,
    offers: [],
    quotes: (row.quotes ?? []).map(toQuote),
    ...(row.form_data && { formData: row.form_data }),
  };
}

/** 지금 물어볼 수 있는 칸 목록. */
function requestSelect() {
  return hasOrgTypeColumn ? `${REQUEST_SELECT}, client_org_type` : REQUEST_SELECT;
}

/** 없는 칸(42703) 때문에 실패했으면 그 칸을 빼고 다시 묻는다. */
function isMissingColumn(error: { code?: string; message?: string } | null) {
  return error?.code === "42703" && (error.message ?? "").includes("client_org_type");
}

// ── 조회 ────────────────────────────────────────────────────
// 어떤 의뢰가 보이는지는 RLS가 정한다. 의뢰사는 자기 회사 의뢰 전부,
// 파트너사는 자기 카테고리의 열린 의뢰 + 자기 회사가 견적을 낸 의뢰.
// 클라이언트에서 거르지 않는다 — 걸러봐야 응답에는 이미 담겨 있으니
// 의미가 없고, 서버가 애초에 안 주는 게 맞다.

// 의뢰사 대시보드: 내 회사가 등록한 의뢰
export async function listMyCompanyRequests(companyId: string): Promise<MatchRequest[]> {
  const run = () => createClient()
    .from("requests")
    .select(requestSelect())
    .eq("company_id", companyId)
    .order("created_at", { ascending: false });

  let { data, error } = await run();
  if (isMissingColumn(error)) { hasOrgTypeColumn = false; ({ data, error } = await run()); }
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as RequestRow[]).map(toRequest);
}

// 파트너사 대시보드: 볼 수 있는 의뢰 전부 (RLS가 범위를 정한다)
// 파트너사로서 보는 의뢰 목록. RLS가 "내 분야의 열린 의뢰 + 내 회사 의뢰"를
// 내주는데, 뒤쪽은 의뢰사 화면 몫이다. 겸업 회사가 자기 의뢰를 파트너
// 화면에서 보면 안 되므로 excludeCompanyId로 걸러낸다. 운영자는 안 넘긴다.
export async function listPartnerRequests(excludeCompanyId?: string): Promise<MatchRequest[]> {
  const run = () => {
    let q = createClient()
      .from("requests")
      .select(requestSelect())
      .order("created_at", { ascending: false });
    if (excludeCompanyId) q = q.neq("company_id", excludeCompanyId);
    return q;
  };

  let { data, error } = await run();
  if (isMissingColumn(error)) { hasOrgTypeColumn = false; ({ data, error } = await run()); }
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as RequestRow[]).map(toRequest);
}

export async function getRequest(id: string): Promise<MatchRequest | null> {
  const run = () => createClient()
    .from("requests")
    .select(requestSelect())
    .eq("id", id)
    .single();

  let { data, error } = await run();
  if (isMissingColumn(error)) { hasOrgTypeColumn = false; ({ data, error } = await run()); }
  if (error || !data) return null;
  return toRequest(data as unknown as RequestRow);
}

// ── 의뢰 쓰기 ───────────────────────────────────────────────

export interface RequestInput {
  title: string;
  category: string;
  description: string;
  budget: string;
  deadline: string;
  formData: Record<string, unknown>;
}

export async function createRequest(
  input: RequestInput,
  companyId: string,
  userId: string
): Promise<MatchRequest> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("requests")
    .insert({
      company_id: companyId,
      created_by: userId,
      title: input.title,
      category: input.category,
      description: input.description,
      budget: input.budget,
      // 빈 문자열은 date 컬럼에 들어가지 않는다
      deadline: input.deadline || null,
      form_data: input.formData,
    })
    .select(requestSelect())
    .single();

  if (error) throw new Error(error.message);
  const made = toRequest(data as unknown as RequestRow);

  // 그 분야 파트너사에게 알린다. 앱 안 알림은 47단계의 트리거가 만들지만
  // 그것만으로는 로그인한 사람만 안다 — 매일 들어와 보지는 않는다.
  //
  // 실패해도 삼킨다. 메일이 안 갔다고 이미 올라간 의뢰를 무를 수는 없다.
  // 안 나간 것은 sendEmail 쪽에서 실패 기록으로 남아 운영자에게 간다.
  //
  // 고칠 때(updateRequest)는 보내지 않는다. 한 건을 두세 번 손보면 그
  // 횟수만큼 메일이 가고, 그런 메일은 곧 안 읽히게 된다.
  void notify("/api/notify/request", { requestId: made.id });

  return made;
}

export async function updateRequest(id: string, input: RequestInput): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from("requests")
    .update({
      title: input.title,
      category: input.category,
      description: input.description,
      budget: input.budget,
      deadline: input.deadline || null,
      form_data: input.formData,
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function withdrawRequest(id: string): Promise<void> {
  const { error } = await createClient().rpc("withdraw_request", { p_request_id: id });
  if (error) throw new Error(error.message);
}

export async function extendDeadline(id: string, days = 5): Promise<void> {
  const { error } = await createClient().rpc("extend_request_deadline", {
    p_request_id: id,
    p_days: days,
  });
  if (error) throw new Error(error.message);
}

// ── 견적 쓰기 ───────────────────────────────────────────────
// 전부 함수를 거친다. 의뢰사와 파트너사가 같은 테이블을 다른 자격으로
// 건드리는데, RLS도 컬럼 권한도 그 둘을 구분하지 못하기 때문이다.

export interface QuoteInput {
  amount?: string;
  duration?: string;
  memo?: string;
  timeline?: TimelineItem[];
  details?: Record<string, string | undefined>;
  attachmentPath?: string;
  attachmentName?: string;
}

export async function upsertMyQuote(
  requestId: string,
  status: QuoteStatus,
  input: QuoteInput = {}
): Promise<void> {
  const { error } = await createClient().rpc("upsert_my_quote", {
    p_request_id: requestId,
    p_status: status,
    p_amount: input.amount ? parseAmount(input.amount) : null,
    p_duration: input.duration ?? null,
    p_memo: input.memo ?? null,
    p_timeline: input.timeline ?? null,
    p_details: input.details ?? {},
    p_attachment_path: input.attachmentPath ?? null,
    p_attachment_name: input.attachmentName ?? null,
  });
  if (error) throw new Error(error.message);
}

export async function withdrawMyQuote(requestId: string): Promise<void> {
  const { error } = await createClient().rpc("withdraw_my_quote", { p_request_id: requestId });
  if (error) throw new Error(error.message);
}

export async function setQuoteStatusAsClient(quoteId: string, status: QuoteStatus): Promise<void> {
  const { error } = await createClient().rpc("set_quote_status_as_client", {
    p_quote_id: quoteId,
    p_status: status,
  });
  if (error) throw new Error(error.message);
}

// 1차 선정/해제. 여러 곳 가능(최대 3곳)이고 연락처는 열리지 않는다.
// 선정된 파트너는 견적을 다시 고칠 수 있다.
/**
 * 결과 메일은 DB 작업이 끝난 뒤에 따로 부른다.
 *
 * 메일 발송을 트랜잭션 안에 넣으면 메일 서버가 느릴 때 매칭 자체가
 * 늦어지고, 발송이 실패하면 이미 성사된 매칭까지 되돌아간다. 그래서
 * 실패해도 삼킨다 — 앱 안 알림은 이미 들어갔고, 메일이 안 갔다고
 * 매칭을 무를 수는 없다.
 */
async function notify(path: string, body: Record<string, string>) {
  try {
    await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    // 사용자에게 보일 일이 아니다.
  }
}

export async function shortlistQuote(quoteId: string, on: boolean): Promise<void> {
  const { error } = await createClient().rpc("shortlist_quote", {
    p_quote_id: quoteId,
    p_on: on,
  });
  if (error) throw new Error(error.message);
  // 해제할 때는 보내지 않는다. 알릴 일이 아니다.
  if (on) await notify("/api/notify/shortlist", { quoteId });
}

export async function acceptQuote(quoteId: string): Promise<void> {
  const supabase = createClient();
  // accept_quote는 갱신된 requests 행을 돌려준다. 그 id가 곧 의뢰 id다.
  const { data, error } = await supabase
    .rpc("accept_quote", { p_quote_id: quoteId })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  const requestId = (data as { id?: string } | null)?.id;
  if (requestId) await notify("/api/notify/match", { requestId });
}

// ── 첨부파일 ────────────────────────────────────────────────
// base64를 행에 담지 않고 Storage에 올린다. 경로 첫 칸이 회사 id여야
// 업로드 정책을 통과한다.

const BUCKET = "quote-attachments";

// Storage 키에는 한글을 쓸 수 없다(Invalid key로 거부된다). 실제 파일명은
// 거의 다 한글이므로, 저장 경로는 안전한 문자로 만들고 원래 이름은 따로
// 컬럼에 담는다. 화면에는 원래 이름이 그대로 보인다.
function safeKey(name: string) {
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? name.slice(dot + 1).replace(/[^a-zA-Z0-9]/g, "").slice(0, 8) : "";
  return ext ? `file.${ext}` : "file";
}

// 받을 파일은 견적서다. 문서 형식만 허용하고 나머지는 막는다.
//
// MIME 타입이 아니라 확장자로 판단한다. .hwp는 브라우저마다 타입이
// 제각각이고(빈 문자열로 오는 경우도 흔하다), 어차피 MIME은 파일을
// 고른 쪽이 마음대로 붙일 수 있어 믿을 값이 못 된다.
//
// 막아야 할 것은 실행파일만이 아니다. .html과 .svg는 스크립트를 품을
// 수 있고, 서명 링크로 열면 Storage 도메인에서 실행된다. 허용 목록
// 방식이라 이런 것들은 따로 열거하지 않아도 자동으로 걸린다.
const ATTACHMENT_EXTS = [
  "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "hwp", "hwpx", "txt", "csv", "zip",
];
export const ATTACHMENT_ACCEPT = ATTACHMENT_EXTS.map((e) => `.${e}`).join(",");
const ATTACHMENT_MAX_BYTES = 5 * 1024 * 1024;

/** 문제가 있으면 사용자에게 보여줄 문구를, 없으면 null을 준다. */
export function validateQuoteAttachment(file: File): string | null {
  const dot = file.name.lastIndexOf(".");
  const ext = dot > 0 ? file.name.slice(dot + 1).toLowerCase() : "";
  if (!ATTACHMENT_EXTS.includes(ext)) {
    return `${ATTACHMENT_EXTS.join(", ").toUpperCase()} 형식만 올릴 수 있습니다.`;
  }
  if (file.size > ATTACHMENT_MAX_BYTES) return "파일 크기는 5MB 이하만 가능합니다.";
  return null;
}

export async function uploadQuoteAttachment(
  companyId: string,
  requestId: string,
  file: File
): Promise<{ path: string; name: string }> {
  // 화면에서도 한 번 거르지만 여기서 다시 본다. input의 accept 속성은
  // 파일 고르는 창의 기본 필터일 뿐이라 "모든 파일"을 고르거나 끌어다
  // 놓으면 그냥 통과한다.
  const err = validateQuoteAttachment(file);
  if (err) throw new Error(err);

  const path = `${companyId}/${requestId}/${Date.now()}-${safeKey(file.name)}`;
  const { error } = await createClient().storage.from(BUCKET).upload(path, file, { upsert: true });
  if (error) throw new Error(error.message);
  return { path, name: file.name };
}

// 비공개 버킷이라 볼 때마다 한시적으로 열리는 링크를 받아야 한다.
export async function getAttachmentUrl(path: string): Promise<string | null> {
  const { data, error } = await createClient().storage.from(BUCKET).createSignedUrl(path, 60 * 10);
  if (error || !data) return null;
  return data.signedUrl;
}

// ── 매칭 성사 후 연락처 ─────────────────────────────────────
// 성사 전에는 서로의 프로필을 읽을 수 없다. 성사된 뒤 이 함수로만 열린다.

export interface MatchContact {
  side: "client" | "partner";
  companyName: string;
  logoPath?: string | null;
  contactName: string;
  // 원래 담당자가 탈퇴해 회사의 다른 담당자로 대체된 연락처인가 (16단계)
  isFallback?: boolean;
  email: string;
  phone: string | null;
}

export async function getMatchContacts(requestId: string): Promise<MatchContact[]> {
  const { data, error } = await createClient().rpc("get_match_contacts", {
    p_request_id: requestId,
  });
  if (error || !data) return [];
  return (data as {
    side: "client" | "partner";
    company_name: string;
    logo_path?: string | null;
    contact_name: string;
    is_fallback?: boolean;
    email: string;
    phone: string | null;
  }[]).map((r) => ({
    side: r.side,
    companyName: r.company_name,
    logoPath: r.logo_path ?? null,
    isFallback: r.is_fallback ?? false,
    contactName: r.contact_name,
    email: r.email,
    phone: r.phone,
  }));
}

// 회사가 파트너사로 등록한 분야(멤버 합집합). 의뢰 등록 화면에서 같은
// 분야를 못 고르게 하는 데 쓴다. 강제는 DB 트리거가 한다(11단계).
export async function getCompanyPartnerCategories(companyId: string): Promise<string[]> {
  const { data, error } = await createClient().rpc("company_partner_categories", {
    p_company_id: companyId,
  });
  if (error) throw new Error(error.message);
  return (data ?? []) as string[];
}

// ── 매칭 확정 후 공개 칸(54단계) ─────────────────────────────
// 적는 순간 의뢰사가 드러나는 칸(임상코드번호, 배송 장소 등)은 requests에
// 넣지 않고 따로 둔다. 매칭 전 파트너사는 읽을 수 없다.

export interface RequestPrivate { data: Record<string, unknown> | null; lines: string[]; attachmentName: string | null }

export async function saveRequestPrivate(requestId: string, data: Record<string, unknown>, lines: string[]): Promise<void> {
  const { error } = await createClient().rpc("save_request_private", {
    p_request_id: requestId, p_data: data, p_lines: lines,
  });
  if (error) throw new Error(error.message);
}

// 볼 수 없거나 없으면 null. 함수가 아직 없을 때(54단계 전)도 null.
export async function getRequestPrivate(requestId: string): Promise<RequestPrivate | null> {
  const { data, error } = await createClient().rpc("get_request_private", { p_request_id: requestId });
  if (error) return null;
  const row = ((data ?? []) as { data: Record<string, unknown> | null; lines: string[] | null; attachment_name?: string | null }[])[0];
  return row ? { data: row.data, lines: row.lines ?? [], attachmentName: row.attachment_name ?? null } : null;
}
