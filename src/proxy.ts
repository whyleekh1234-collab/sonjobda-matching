import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabasePublishableKey, supabaseUrl } from "@/lib/supabase/env";
import { SITE_LOCK_COOKIE, hasSiteAccess, siteLockCode } from "@/lib/siteLock";
import { ADMIN_MFA_COOKIE } from "@/lib/adminMfa";

// Supabase 세션 쿠키는 액세스 토큰이 만료되면(기본 1시간) 서버가 매 요청마다
// 갱신해줘야 한다. 이걸 안 하면 로그인이 슬며시 끊긴다. 요청 경로 보호도
// 여기서 같이 한다 — 지금까지는 클라이언트 useEffect 리다이렉트뿐이라
// 페이지 소스가 잠깐이라도 내려간 뒤에 쫓겨났다.
//
// 파일명은 proxy.ts다. Next.js 16부터 middleware.ts는 deprecated고 proxy.ts로
// 이름이 바뀌었다. (https://nextjs.org/docs/messages/middleware-to-proxy)

// 로그인한 회원만 쓰는 화면. 데이터는 RLS가 따로 막지만, 막기 전에
// 화면이 열리면 비어 있는 껍데기를 보여주게 되고 검색엔진도 그것을
// 주워간다. 들어오기 전에 돌려보낸다.
const PROTECTED_PREFIXES = ["/dashboard", "/mypage", "/notifications", "/request/new", "/partners", "/hotdeals"];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 비공개 운영 중이면 접속 코드부터 확인한다. 코드 입력 화면과 그 제출
  // 경로만 열어 둔다. 검색엔진도 색인하지 못하게 막는다.
  if (siteLockCode()) {
    // robots.txt는 열어 둔다. 색인을 막으라는 지시를 읽으려면 크롤러가
    // 그 파일에는 닿아야 한다 — 접속 코드 화면으로 돌려보내면 지시를
    // 전달할 길이 없다.
    const isGate =
      pathname === "/gate" || pathname === "/api/gate" || pathname === "/robots.txt";
    if (!isGate && !(await hasSiteAccess(request.cookies.get(SITE_LOCK_COOKIE)?.value))) {
      const gate = new URL("/gate", request.url);
      if (pathname !== "/") gate.searchParams.set("next", pathname);
      return NextResponse.redirect(gate);
    }
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const needsUser = PROTECTED_PREFIXES.some((p) => pathname.startsWith(p));
  if (needsUser && !user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // 운영자는 회원 화면에 들어올 수 없다. 로그인 쪽에서도 막지만, 이미
  // 세션을 들고 주소를 직접 치는 경우가 남는다.
  if (needsUser && user) {
    const { data: me } = await supabase
      .from("profiles")
      .select("is_platform_admin")
      .eq("id", user.id)
      .single();
    if (me?.is_platform_admin) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
  }

  const isAdminRoute = pathname.startsWith("/admin") && pathname !== "/admin/login";
  if (isAdminRoute) {
    if (!user) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
    const { data: profile } = await supabase
      .from("profiles")
      .select("is_platform_admin")
      .eq("id", user.id)
      .single();
    if (!profile?.is_platform_admin) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }

    // 2단계 인증까지 통과했는지 본다. 비밀번호만으로는 여기를 넘지 못한다.
    //
    // 이 검사가 화면이 아니라 여기 있는 이유는, 로그인 화면을 건너뛰고
    // /admin 주소를 직접 쳐도 막아야 하기 때문이다.
    //
    // 쿠키에는 임의의 토큰만 들어 있고 실체는 DB에 있다. "통과함" 같은 값을
    // 쿠키에 담으면 브라우저에서 고쳐 쓸 수 있다. 토큰이 내 것이고 아직
    // 살아 있는지는 DB가 판단한다.
    const token = request.cookies.get(ADMIN_MFA_COOKIE)?.value;
    if (!token) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
    const { data: valid } = await supabase.rpc("admin_mfa_session_valid", { p_token: token });
    if (!valid) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
  }

  if (siteLockCode()) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

export const config = {
  matcher: [
    // 정적 자산과 이미지 최적화 경로는 제외한다.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2?)$).*)",
  ],
};
