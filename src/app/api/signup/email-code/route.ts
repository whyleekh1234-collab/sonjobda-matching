import { createHash, randomInt } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient, hasAdminKey } from "@/lib/supabase/admin";
import { sendEmail, signupCodeTemplate } from "@/lib/email";

// 회원가입 이메일 인증(56단계).
//
// 번호는 서버에서만 만들고 서버에서만 확인한다. 확인에 성공하면
// email_verifications 행에 used_at을 찍는다. 계정이 만들어질 때 DB 트리거가
// 30분 안에 찍힌 기록이 있는지 보고, 있으면 그 기록을 써 버린다.

const PURPOSE = "signup";
const CODE_TTL_MINUTES = 10;
const MAX_ATTEMPTS = 5;
const MAX_CODES_PER_HOUR = 5;
const COOLDOWN_SECONDS = 60;

const hashCode = (email: string, code: string) =>
  createHash("sha256").update(`${email}:${code}`).digest("hex");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  let body: { action?: "send" | "verify"; email?: string; code?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "잘못된 요청입니다." }, { status: 400 });
  }

  const email = (body.email ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return NextResponse.json({ message: "올바른 이메일 형식을 입력해주세요." }, { status: 400 });
  }

  if (!hasAdminKey()) {
    return NextResponse.json(
      { message: "서버 설정 문제로 인증번호를 보낼 수 없습니다. 관리자에게 문의해주세요." },
      { status: 503 }
    );
  }

  const admin = createAdminClient();

  if (body.action === "send") {
    await admin.rpc("purge_expired_email_codes");

    const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { data: recent } = await admin
      .from("email_verifications")
      .select("created_at")
      .eq("email", email)
      .eq("purpose", PURPOSE)
      .gte("created_at", hourAgo)
      .order("created_at", { ascending: false });

    const list = recent ?? [];
    if (list.length >= MAX_CODES_PER_HOUR) {
      return NextResponse.json(
        { message: "인증번호를 너무 자주 요청했습니다. 1시간 뒤에 다시 시도해주세요." },
        { status: 429 }
      );
    }
    if (list[0]) {
      const waited = (Date.now() - new Date(list[0].created_at).getTime()) / 1000;
      if (waited < COOLDOWN_SECONDS) {
        const left = Math.ceil(COOLDOWN_SECONDS - waited);
        return NextResponse.json(
          { message: `${left}초 뒤에 다시 요청할 수 있습니다.`, retryAfter: left },
          { status: 429 }
        );
      }
    }

    // 앞서 보낸 번호는 쓸 수 없게 한다. 가장 최근 메일의 번호만 맞다.
    await admin
      .from("email_verifications")
      .update({ attempts: MAX_ATTEMPTS })
      .eq("email", email)
      .eq("purpose", PURPOSE)
      .is("used_at", null);

    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    const { error } = await admin.from("email_verifications").insert({
      email,
      purpose: PURPOSE,
      code_hash: hashCode(email, code),
      expires_at: new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000).toISOString(),
    });
    if (error) {
      return NextResponse.json({ message: "인증번호 발급에 실패했습니다." }, { status: 500 });
    }

    const result = await sendEmail(email, "[손잡다매칭] 회원가입 이메일 인증번호", signupCodeTemplate(code));
    if (!result.sent) {
      if (process.env.NODE_ENV !== "production") {
        return NextResponse.json({ sent: false, devCode: code, reason: result.reason });
      }
      return NextResponse.json(
        { message: "메일을 보내지 못했습니다. 주소를 확인하고 다시 시도해주세요." },
        { status: 502 }
      );
    }
    return NextResponse.json({ sent: true, ttlMinutes: CODE_TTL_MINUTES });
  }

  if (body.action === "verify") {
    const { data: rows } = await admin
      .from("email_verifications")
      .select("id, code_hash, attempts, expires_at")
      .eq("email", email)
      .eq("purpose", PURPOSE)
      .is("used_at", null)
      .order("created_at", { ascending: false })
      .limit(1);

    const row = rows?.[0];
    if (!row || new Date(row.expires_at) < new Date()) {
      return NextResponse.json({ message: "인증번호가 만료되었습니다. 다시 받아주세요." }, { status: 400 });
    }
    if (row.attempts >= MAX_ATTEMPTS) {
      return NextResponse.json({ message: "입력 횟수를 넘었습니다. 인증번호를 다시 받아주세요." }, { status: 429 });
    }

    if (row.code_hash !== hashCode(email, (body.code ?? "").trim())) {
      await admin.from("email_verifications").update({ attempts: row.attempts + 1 }).eq("id", row.id);
      const left = MAX_ATTEMPTS - row.attempts - 1;
      return NextResponse.json(
        { message: left > 0 ? `인증번호가 맞지 않습니다. (${left}번 남음)` : "입력 횟수를 넘었습니다. 인증번호를 다시 받아주세요." },
        { status: 400 }
      );
    }

    await admin.from("email_verifications").update({ used_at: new Date().toISOString() }).eq("id", row.id);
    return NextResponse.json({ verified: true });
  }

  return NextResponse.json({ message: "알 수 없는 요청입니다." }, { status: 400 });
}
