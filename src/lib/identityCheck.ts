// 의뢰서 글에서 의뢰사를 알 수 있는 부분을 찾는다.
//
// 의뢰 내용은 매칭 전에도 파트너사에게 보인다. 회사명, 이메일, 전화번호,
// 사업자등록번호, 홈페이지 주소가 글에 섞여 있으면 비공개 매칭이 무너진다.
// 막지는 않는다 — 제품명처럼 기계가 판단할 수 없는 것도 있고, 정상적인
// 문장이 걸릴 수도 있다. 미리보기에서 표시만 해 주고 판단은 사람이 한다.

export type Risk = { text: string; why: string };

const PATTERNS: { re: RegExp; why: string }[] = [
  { re: /[\w.+-]+@[\w-]+\.[\w.-]+/g, why: "이메일 주소" },
  { re: /\b0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}\b/g, why: "전화번호" },
  { re: /\b\d{3}-?\d{2}-?\d{5}\b/g, why: "사업자등록번호 형식" },
  { re: /\b(?:https?:\/\/|www\.)\S+/gi, why: "웹 주소" },
];

// "(주)손잡다메디칼", "주식회사 손잡다메디칼"에서 "손잡다메디칼"만 남긴다.
export function coreCompanyName(name: string): string {
  return name
    .replace(/\(\s*(주|유|사|재)\s*\)|㈜|주식회사|유한회사|유한책임회사|\b(co\.?,?\s*ltd\.?|inc\.?|corp\.?)\b/gi, "")
    .replace(/\s+/g, "")
    .replace(/^[.,·]+|[.,·]+$/g, "")
    .trim();
}

export function findIdentityRisks(text: string, companyName?: string): Risk[] {
  const out: Risk[] = [];
  const seen = new Set<string>();
  const add = (t: string, why: string) => { const k = t.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push({ text: t, why }); } };

  const core = companyName ? coreCompanyName(companyName) : "";
  if (core.length >= 2) {
    // 띄어쓰기를 달리 적어도 잡는다: "손잡다 메디칼"
    const loose = new RegExp(core.split("").map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s*"), "gi");
    for (const m of text.matchAll(loose)) add(m[0], "회사 이름");
  }
  for (const { re, why } of PATTERNS) for (const m of text.matchAll(re)) add(m[0], why);
  return out;
}
