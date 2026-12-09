// 운영자 계정 생성.
//
// 운영자는 손잡다메디칼 직원이지 의뢰사·파트너사 회원이 아니다. 그런데
// 지금까지는 운영자를 두려면 그 사람이 먼저 사업자등록번호로 회원가입을
// 하고 승인까지 받아야 했다. 앞뒤가 안 맞는다.
//
// 그래서 관리자 화면에서 계정을 직접 만든다. 가입 절차를 타지 않으므로
// 사업자등록번호 조회도, 승인 대기도 없다.
//
// 만드는 순서가 중요하다. 운영자도 「초대로 회사에 합류」하는 길을 탄다.
// 가입 트리거(handle_new_user)가 이미 검증해 둔 길이라 따로 새 길을 내지 않는다.
//   1. 운영자를 만드는 사람의 회사(손잡다메디칼)로 초대를 만든다. 승인 없이
//      들어오게 auto_approve를 켠다 — 운영자가 직접 추가하는 것 자체가 승인이다.
//   2. 그 초대 토큰과 회사 사업자번호를 메타데이터에 넣어 계정을 만든다.
//      트리거가 초대를 확인하고 승인된 프로필을 만든다.
//   3. 운영자 권한을 켠다. 그 순간 트리거가 SJ-ADMIN-0000으로 바꿔 준다.
//
// 전에는 메타데이터를 비워 두면 트리거가 알아서 지나가고, 프로필은 서버가
// 직접 넣었다. 40단계부터 트리거가 사업자번호가 없으면 막도록 바뀌면서
// 운영자 추가가 첫 단계에서 실패했다. 화면에는 「계정을 만들지 못했습니다」만
// 떠서 이유를 알 수 없었다.
//
// 50단계에서 트리거가 app_metadata 표시를 보면 지나가게 했지만 소용없었다.
// Supabase는 계정을 먼저 만들고 app_metadata를 그다음에 적어서, 트리거가
// 도는 순간에는 표시가 없다. 그 줄은 해가 없어 남아 있지만 쓰이지 않는다.
//
// 어느 단계에서든 실패하면 앞 단계에서 만든 것을 지운다.

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasAdminKey } from "@/lib/supabase/admin";
import { reportServerFailure } from "@/lib/failureLog";
import { isSuperAdmin } from "@/lib/superAdmin";

export async function POST(request: Request) {
  if (!hasAdminKey()) {
    return NextResponse.json({ message: "서버 설정이 올바르지 않습니다." }, { status: 500 });
  }

  // 인증을 입력값 검증보다 먼저 한다. 순서가 거꾸로면 로그인하지 않은
  // 사람에게도 "어떤 값을 어떤 형식으로 보내야 하는지"를 알려주게 된다.
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ message: "로그인이 필요합니다." }, { status: 401 });

  const admin = createAdminClient();
  const { data: me, error: meErr } = await admin
    .from("profiles")
    .select("is_platform_admin, company_id")
    .eq("id", user.id)
    .single();

  if (meErr) {
    return NextResponse.json({ message: `계정 정보를 읽지 못했습니다. (${meErr.message})` }, { status: 500 });
  }
  if (!me?.is_platform_admin) {
    return NextResponse.json({ message: "운영자 권한이 필요합니다." }, { status: 403 });
  }
  // 운영자를 들이는 일은 슈퍼 운영자만 한다(52단계).
  if (!(await isSuperAdmin(admin, user.id))) {
    return NextResponse.json({ message: "슈퍼 운영자만 운영자를 추가할 수 있습니다." }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    name?: string; email?: string; password?: string; mfaEmail?: string;
  };
  const name = (body.name ?? "").trim();
  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";
  const mfaEmail = (body.mfaEmail ?? "").trim().toLowerCase();

  if (!name) return NextResponse.json({ message: "이름을 입력해주세요." }, { status: 400 });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ message: "로그인 이메일 형식을 확인해주세요." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ message: "비밀번호는 8자 이상이어야 합니다." }, { status: 400 });
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mfaEmail)) {
    return NextResponse.json({ message: "인증번호 받을 주소 형식을 확인해주세요." }, { status: 400 });
  }
  // 같은 메일함이면 비밀번호 재설정과 인증번호 수신이 한 곳에서 된다.
  // 그건 2단계 인증이 아니다.
  if (mfaEmail === email) {
    return NextResponse.json(
      { message: "인증번호 주소는 로그인 이메일과 달라야 합니다." },
      { status: 400 }
    );
  }

  // 이유를 가리지 않는다. 운영자만 보는 화면이고, 가려 두면 무엇을 고칠지
  // 알 수 없다 — 40단계 이후 운영자 추가가 막힌 것도 이 문구 뒤에 숨어 있었다.
  const fail = async (step: string, reason: string, status = 500) => {
    await reportServerFailure("운영자 추가", `${step}: ${reason}`);
    return NextResponse.json({ message: `${step}하지 못했습니다. (${reason})` }, { status });
  };

  const { data: company, error: companyErr } = await admin
    .from("companies")
    .select("business_number")
    .eq("id", me.company_id)
    .single();
  if (companyErr || !company) return fail("회사 정보 확인", companyErr?.message ?? "회사 없음");

  // 1) 초대. 회사·이메일 조합은 하나만 둘 수 있어, 같은 주소로 남은 예전
  //    초대(실패한 시도, 지운 운영자를 다시 넣는 경우)는 먼저 지운다.
  await admin.from("company_invites").delete().eq("company_id", me.company_id).eq("email", email);
  const { data: invite, error: inviteErr } = await admin
    .from("company_invites")
    .insert({
      company_id: me.company_id,
      email,
      invited_by: user.id,
      roles: ["client"],          // 운영자는 회원 목록·통계에서 빠지므로 형식상의 값이다
      partner_categories: [],
      auto_approve: true,
    })
    .select("id, token")
    .single();
  if (inviteErr || !invite) return fail("초대 생성", inviteErr?.message ?? "알 수 없음");

  // 2) 계정. 메일 인증 절차는 건너뛴다 — 운영자가 직접 만든 계정이다.
  //    계정 생성 트리거(56단계)는 인증 기록을 요구하므로 서버가 확인 기록을
  //    직접 넣는다. 계정이 만들어지면 트리거가 이 기록을 써 버린다.
  const { data: verification } = await admin
    .from("email_verifications")
    .insert({
      email: email.toLowerCase(),
      purpose: "signup",
      code_hash: "server",
      expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      used_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name, business_number: company.business_number, invite_token: invite.token },
  });
  if (createErr || !created.user) {
    await admin.from("company_invites").delete().eq("id", invite.id);
    if (verification) await admin.from("email_verifications").delete().eq("id", verification.id);
    const reason = createErr?.message ?? "알 수 없음";
    if (/already|registered|exists/i.test(reason)) {
      return NextResponse.json({ message: "이미 가입된 이메일입니다." }, { status: 400 });
    }
    return fail("계정 생성", reason, 400);
  }
  const newId = created.user.id;

  // 3) 권한. 여기서 회원번호가 SJ-ADMIN-0000으로 바뀐다.
  //    바뀐 줄이 있는지까지 본다. 트리거가 프로필을 만들지 않았으면 이
  //    업데이트는 0줄을 바꾸고도 오류 없이 끝나, 화면에 「만들었습니다」가 뜬다.
  const { data: granted, error: adminErr } = await admin
    .from("profiles")
    .update({ is_platform_admin: true, mfa_email: mfaEmail })
    .eq("id", newId)
    .select("id");
  if (adminErr || !granted || granted.length === 0) {
    await admin.auth.admin.deleteUser(newId);   // 프로필은 계정을 따라 지워진다
    await admin.from("company_invites").delete().eq("id", invite.id);
    return fail("운영자 권한 부여", adminErr?.message ?? "프로필이 만들어지지 않았습니다");
  }

  return NextResponse.json({ created: true });
}
