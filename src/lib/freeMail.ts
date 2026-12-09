// 누구나 만들 수 있는 무료 메일 주소인지 본다.
//
// 가입을 막지는 않는다(사용자 결정 2026-12-09). 회사 도메인이 아닌 주소로
// 가입하면 관리자 승인 화면에 「무료 메일」 표시를 띄워 승인할 때 참고한다.

const FREE_MAIL_DOMAINS = new Set([
  // 국내
  "naver.com", "daum.net", "hanmail.net", "kakao.com", "nate.com", "empas.com",
  "hotmail.co.kr", "korea.com", "chol.com", "dreamwiz.com", "paran.com", "lycos.co.kr",
  "freechal.com", "hanafos.com", "netian.com", "hitel.net", "unitel.co.kr",
  // 해외
  "gmail.com", "googlemail.com", "hotmail.com", "outlook.com", "outlook.kr", "live.com",
  "live.co.kr", "msn.com", "yahoo.com", "yahoo.co.kr", "ymail.com", "icloud.com",
  "me.com", "mac.com", "aol.com", "proton.me", "protonmail.com", "gmx.com", "zoho.com",
  "mail.com", "yandex.com", "qq.com", "163.com", "126.com",
]);

export function isFreeMail(email: string | null | undefined): boolean {
  const domain = (email ?? "").trim().toLowerCase().split("@")[1];
  return !!domain && FREE_MAIL_DOMAINS.has(domain);
}
