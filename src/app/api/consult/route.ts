// 이용 상담 신청(2026-12). 가입 전 방문자가 남긴다.
//
// 기존 문의 테이블(inquiries)에 type = 'consult'로 넣는다. 관리자 화면의
// 문의 관리에서 그대로 보고 답한다. 따로 운영자 메일도 보낸다 — 상담은
// 빨리 연락할수록 가입으로 이어진다.
//
// 받는 주소는 서버가 정한다. 화면이 보낸 값은 내용으로만 쓰고, 메일에 넣을
// 때는 모두 이스케이프한다. 같은 이메일로 1시간에 3건까지만 받는다.

import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient, hasAdminKey } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";

const ALWAYS = "contact@sonjobdamd.com";
const MAX_PER_HOUR = 3;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLE_LABEL: Record<string, string> = {
  client: "의뢰사로 이용",
  partner: "파트너사로 참여",
  unsure: "아직 모르겠음",
};

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const clip = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "잘못된 요청입니다." }, { status: 400 });
  }

  const company = clip(body.company, 100);
  const name = clip(body.name, 50);
  const email = clip(body.email, 254).toLowerCase();
  const phone = clip(body.phone, 30);
  const role = ROLE_LABEL[String(body.role)] ? String(body.role) : "unsure";
  const categories = Array.isArray(body.categories)
    ? body.categories.map((c) => clip(c, 30)).filter(Boolean).slice(0, 10)
    : [];
  const message = clip(body.message, 2000);

  if (company.length < 2) return NextResponse.json({ message: "회사명을 입력해주세요." }, { status: 400 });
  if (name.length < 2) return NextResponse.json({ message: "담당자명을 입력해주세요." }, { status: 400 });
  if (!EMAIL_RE.test(email)) return NextResponse.json({ message: "올바른 이메일을 입력해주세요." }, { status: 400 });
  if (body.agree !== true) return NextResponse.json({ message: "개인정보 수집·이용에 동의해주세요." }, { status: 400 });

  if (!hasAdminKey()) {
    return NextResponse.json({ message: "지금은 접수할 수 없습니다. contact@sonjobdamd.com으로 연락해주세요." }, { status: 503 });
  }
  const admin = createAdminClient();

  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count } = await admin
    .from("inquiries")
    .select("id", { count: "exact", head: true })
    .eq("type", "consult")
    .eq("email", email)
    .gte("created_at", hourAgo);
  if ((count ?? 0) >= MAX_PER_HOUR) {
    return NextResponse.json({ message: "이미 접수되었습니다. 담당자가 곧 연락드립니다." }, { status: 429 });
  }

  const lines = [
    `구분: ${ROLE_LABEL[role]}`,
    categories.length ? `관심 분야: ${categories.join(", ")}` : null,
    message ? `\n${message}` : null,
  ].filter(Boolean);

  const { error } = await admin.from("inquiries").insert({
    company,
    name,
    email,
    phone: phone || null,
    type: "consult",
    title: `[이용 상담] ${company}`,
    message: lines.join("\n"),
  });
  if (error) {
    return NextResponse.json({ message: "접수하지 못했습니다. 잠시 후 다시 시도해주세요." }, { status: 500 });
  }

  // 운영자 메일. 실패해도 접수는 끝났다 — 관리자 화면에 이미 올라가 있다.
  const { data: operators } = await admin.from("profiles").select("mfa_email").eq("is_platform_admin", true);
  const to = [...new Set([ALWAYS, ...(operators ?? []).map((o) => o.mfa_email).filter((e): e is string => Boolean(e))])];
  const rows: [string, string][] = [
    ["회사", company],
    ["담당자", name],
    ["이메일", email],
    ["연락처", phone || "-"],
    ["구분", ROLE_LABEL[role]],
    ["관심 분야", categories.join(", ") || "-"],
    ["내용", message || "-"],
  ];
  const html = `
  <div style="font-family:system-ui,-apple-system,'Apple SD Gothic Neo',sans-serif;max-width:520px;margin:0 auto;padding:24px">
    <h2 style="margin:0 0 16px;font-size:18px;color:#0f172a">이용 상담 신청이 들어왔습니다</h2>
    <table style="width:100%;border-collapse:collapse;font-size:14px">
      ${rows.map(([k, v]) => `<tr><td style="padding:8px 0;color:#64748b;width:90px;vertical-align:top">${k}</td><td style="padding:8px 0;color:#0f172a;white-space:pre-line">${esc(v)}</td></tr>`).join("")}
    </table>
    <p style="margin:20px 0 0"><a href="https://www.sonjobdamd.com/admin" style="color:#2563eb">관리자 화면에서 보기</a></p>
  </div>`;
  await Promise.all(to.map((addr) => sendEmail(addr, `[손잡다매칭] 이용 상담 신청 · ${company}`, html).catch(() => null)));

  return NextResponse.json({ ok: true });
}
