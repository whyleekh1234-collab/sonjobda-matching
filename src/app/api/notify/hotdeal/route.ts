// 웨비나 핫딜 메일(58단계).
//
// 신청이 들어오면 파트너사에게, 수락되면 의뢰사에게 보낸다. 앱 안 알림은
// DB 함수가 만든다. 메일에는 상대 회사명을 적지 않는다.

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasAdminKey } from "@/lib/supabase/admin";
import { hotdealTemplate, sendEmail } from "@/lib/email";

// 시연 계정 주소. 반송이 쌓이지 않게 거른다(notify/request와 같은 이유).
const UNDELIVERABLE = ["test.com", "example.com", "example.net", "example.org"];

export async function POST(request: Request) {
  if (!hasAdminKey()) return NextResponse.json({ sent: 0 });

  const { event, dealId } = (await request.json().catch(() => ({}))) as { event?: string; dealId?: string };
  if (!dealId || (event !== "applied" && event !== "accepted")) {
    return NextResponse.json({ message: "잘못된 요청입니다." }, { status: 400 });
  }
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) return NextResponse.json({ message: "로그인이 필요합니다." }, { status: 401 });

  const admin = createAdminClient();
  const { data: me } = await admin.from("profiles").select("company_id").eq("id", user.id).single();
  const { data: deal } = await admin.from("webinar_deals").select("title, company_id, matched_at").eq("id", dealId).single();
  if (!me || !deal) return NextResponse.json({ message: "찾을 수 없습니다." }, { status: 404 });

  // 방금 그 일을 한 회사만 부를 수 있다. 1분이 지난 일로는 보내지 않는다.
  let target: string | null = null;
  const minuteAgo = Date.now() - 60_000;
  if (event === "applied") {
    const { data: app } = await admin.from("webinar_deal_applications").select("created_at")
      .eq("deal_id", dealId).eq("company_id", me.company_id).eq("status", "applied").maybeSingle();
    if (app && Date.parse(app.created_at) >= minuteAgo) target = deal.company_id;
  } else if (me.company_id === deal.company_id && deal.matched_at && Date.parse(deal.matched_at) >= minuteAgo) {
    const { data: app } = await admin.from("webinar_deal_applications").select("company_id")
      .eq("deal_id", dealId).eq("status", "accepted").maybeSingle();
    target = app?.company_id ?? null;
  }
  if (!target) return NextResponse.json({ message: "보낼 대상이 없습니다." }, { status: 403 });

  const { data: members } = await admin.from("profiles").select("id").eq("company_id", target).eq("status", "approved");
  const link = `${new URL(request.url).origin}/hotdeals`;
  const subject = event === "applied"
    ? "[손잡다매칭] 웨비나 핫딜에 신청이 들어왔습니다"
    : "[손잡다매칭] 웨비나 핫딜이 매칭되었습니다";
  let sent = 0;
  for (const m of members ?? []) {
    const to = (await admin.auth.admin.getUserById(m.id)).data.user?.email;
    if (!to || UNDELIVERABLE.includes(to.split("@")[1]?.toLowerCase() ?? "")) continue;
    const r = await sendEmail(to, subject, hotdealTemplate(event, deal.title, link));
    if (r.sent) sent++;
  }
  return NextResponse.json({ sent });
}
