// 의뢰서 첨부파일 열람 링크(55단계).
//
// 매칭 전에는 아무도 열 수 없다. 의뢰를 올린 회사, 운영자, 최종 매칭된
// 파트너사만 연다. 자격 판단은 화면이 아니라 여기서, 요청마다 다시 한다.
// 링크는 10분이면 만료된다.

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasAdminKey } from "@/lib/supabase/admin";

const BUCKET = "request-attachments";
const TTL_SEC = 10 * 60;

export async function POST(request: Request) {
  if (!hasAdminKey()) {
    return NextResponse.json({ message: "서버 설정이 올바르지 않습니다." }, { status: 500 });
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ message: "로그인이 필요합니다." }, { status: 401 });

  const { requestId } = (await request.json().catch(() => ({}))) as { requestId?: string };
  if (!requestId) return NextResponse.json({ message: "requestId가 필요합니다." }, { status: 400 });

  // 호출자의 세션으로 묻는다 — current_company_id()가 제 회사를 가리킨다.
  const { data: allowed, error: checkErr } = await supabase.rpc("can_view_request_private", { p_request_id: requestId });
  if (checkErr) return NextResponse.json({ message: `확인하지 못했습니다. (${checkErr.message})` }, { status: 500 });
  if (allowed !== true) {
    return NextResponse.json({ message: "첨부파일은 최종 매칭 후에 공개됩니다." }, { status: 403 });
  }

  const admin = createAdminClient();
  const { data: row } = await admin
    .from("request_private")
    .select("attachment_path")
    .eq("request_id", requestId)
    .maybeSingle();
  if (!row?.attachment_path) return NextResponse.json({ message: "첨부파일이 없습니다." }, { status: 404 });

  const { data, error } = await admin.storage.from(BUCKET).createSignedUrl(row.attachment_path, TTL_SEC);
  if (error || !data) return NextResponse.json({ message: "열람 링크를 만들지 못했습니다." }, { status: 500 });
  return NextResponse.json({ url: data.signedUrl });
}
