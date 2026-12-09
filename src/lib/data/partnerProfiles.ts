import { createClient } from "@/lib/supabase/client";

// 파트너사 프로필(회사 역량). 회사 단위 하나.
//
// 항목 정의를 여기 한 곳에 둔다 — 편집 화면, 열람 카드, 나중에 AI 추천
// 프롬프트가 전부 같은 정의를 쓴다. 분야별로 물어볼 게 달라서 공통 항목과
// 분야별 항목(extra)을 나눈다.

export interface PartnerProfile {
  companyId: string;
  intro: string;
  therapeuticAreas: string[];
  phases: string[];
  regions: string[];
  employees: number | null;
  annualProjects: number | null;
  certifications: string[];
  trackRecord: string;
  extra: Record<string, string | string[]>;
  updatedAt?: string;
  verifiedAt?: string | null;
  // 회사소개서. 경로는 비공개라 열람은 서버가 자격을 따져 서명 링크로만 내준다.
  profileDocName?: string | null;
  hasProfileDoc?: boolean;
}

export const EMPTY_PROFILE: Omit<PartnerProfile, "companyId"> = {
  intro: "",
  therapeuticAreas: [],
  phases: [],
  regions: [],
  employees: null,
  annualProjects: null,
  certifications: [],
  trackRecord: "",
  extra: {},
};

// ── 선택지 ──────────────────────────────────────────────────

export const THERAPEUTIC_AREAS = [
  "종양", "심혈관", "대사/내분비", "중추신경계", "감염", "호흡기", "소화기",
  "근골격/류마티스", "피부", "안과", "비뇨/신장", "혈액", "희귀질환", "백신",
  "정신건강", "소아", "기타",
];

export const PHASES = ["Phase I", "Phase II", "Phase III", "Phase IV", "IIT", "PMS", "BE", "RWE", "의료기기 탐색/확증"];

export const REGIONS = ["국내", "일본", "중국", "아시아(기타)", "미국", "유럽", "글로벌"];

// 인증.
//
// 임상 → 생산 → 품질·경영 → 시험·검사 → 유통 → 정보보호 → 기업 순으로
// 묶어 둔다. 체크박스가 길어지지만, 인증은 파트너사가 자기 역량을 정량으로
// 드러낼 거의 유일한 항목이라 빠진 것이 있으면 그만큼 못 보여준다.
//
// 분야가 여덟 개로 늘어난 만큼 목록도 넓혔다. 전에는 CRO 쪽에 치우쳐 있어
// 생산·원료·소모품 파트너사는 표시할 것이 거의 없었다.
export const CERTIFICATIONS = [
  // 임상·비임상
  "KGCP", "ICH-GCP", "ISO 14155", "GLP",
  // 생산
  "GMP", "KGMP", "EU-GMP", "cGMP(FDA)", "PIC/S GMP", "ISO 22716(화장품)", "HACCP", "ISO 22000",
  // 품질·경영
  "ISO 9001", "ISO 13485", "ISO 37001", "ISO 14001", "ISO 45001",
  // 시험·검사
  "ISO 15189", "ISO/IEC 17025", "KOLAS", "CAP/CLIA",
  // 유통
  "GDP(유통)", "KGSP",
  // 정보보호
  "ISO 27001", "ISO 27701", "ISMS-P",
  // 기업
  "혁신형 제약기업", "기업부설연구소",
  "기타",
];

// 분야별 항목. key는 extra에 저장되는 이름. column이 있으면 extra가 아니라
// 프로필 컬럼(therapeuticAreas 등)에 저장되는 공통 항목을 그 분야 카드에서
// 물어본다는 뜻이다 — 질환영역·Phase·지역은 임상 분야(CRO·SMO)에서만 의미가 있다.
export type ExtraField = {
  key: string;
  label: string;
  type: "text" | "number" | "multi";
  options?: string[];
  placeholder?: string;
  column?: "therapeuticAreas" | "phases" | "regions";
};

// 분야마다 2~4개만 묻는다.
//
// 항목을 늘릴수록 작성률이 떨어진다. 그러면서도 체크박스로는 레퍼런스나
// 수행 사례를 담을 수 없어, 부담만 있고 보여줄 것은 적었다. 깊이는
// 회사소개서(phase26)가 맡고, 여기는 "의뢰사가 숫자로 비교하는 것"만 둔다.
//
// 지역·제공 서비스·EDC처럼 빠진 항목의 기존 입력값은 extra에 그대로
// 남아 있다 — 지우지 않는다. 나중에 되살릴 수도 있다.
const CLINICAL_COMMON: ExtraField[] = [
  { key: "therapeuticAreas", label: "전문 질환영역", type: "multi", options: THERAPEUTIC_AREAS, column: "therapeuticAreas" },
  { key: "phases", label: "경험 단계", type: "multi", options: PHASES, column: "phases" },
];

export const EXTRA_FIELDS: Record<string, ExtraField[]> = {
  "CRO": [
    ...CLINICAL_COMMON,
    { key: "cra_count", label: "보유 CRA 수", type: "number" },
    { key: "site_network", label: "협력 기관(병원) 수", type: "number" },
  ],
  "CMO/CDMO": [
    { key: "dosage_forms", label: "생산 가능 제형", type: "multi",
      options: ["경구 고형", "주사제", "바이오의약품", "세포/유전자치료제", "외용제", "흡입제", "원료의약품(API)"] },
    { key: "gmp_scope", label: "GMP 인증 범위", type: "text", placeholder: "예: MFDS, FDA, EU-GMP" },
  ],
  "SMO": [
    ...CLINICAL_COMMON,
    { key: "crc_count", label: "보유 CRC 수", type: "number" },
    { key: "site_count", label: "관리 실시기관 수", type: "number" },
  ],
  "RA/인허가": [
    { key: "products", label: "인허가 경험 품목", type: "multi",
      options: ["합성의약품", "바이오의약품", "제네릭", "의료기기 1·2등급", "의료기기 3·4등급", "체외진단", "화장품", "건강기능식품"] },
    { key: "agencies", label: "대응 규제기관", type: "multi", options: ["MFDS", "FDA", "EMA", "PMDA", "NMPA", "기타"] },
  ],
  "소모품 공급": [
    { key: "items", label: "공급 품목", type: "multi",
      options: ["인쇄물(ICF/CRF)", "라벨/포장", "연구용 키트", "검체 용기", "의료 소모품", "냉장/냉동 물류"] },
    { key: "lead_time", label: "평균 납기", type: "text", placeholder: "예: 발주 후 5영업일" },
  ],
  "마케팅 대행": [
    // 의뢰서의 마케팅 유형(lib/marketingSpec.ts)과 같은 이름을 쓴다. 개편 전에
    // 고른 값(CSO 등)은 extra에 그대로 남는다 — 지우지 않는다.
    { key: "mkt_types", label: "수행 가능 유형", type: "multi",
      options: ["웨비나", "오프라인 심포지엄", "소규모 미팅(ABM·RTM)", "학회 부스 운영", "환자 지원 프로그램(PSP·PAP)", "디지털 마케팅", "인쇄물 제작"] },
    { key: "annual_events", label: "연간 행사 수행 건수", type: "number" },
  ],
  "기업보험": [
    { key: "insurers", label: "제휴 보험사", type: "text", placeholder: "예: ○○화재, △△손보" },
    { key: "coverage", label: "취급 보험", type: "multi",
      options: ["임상시험 보험", "영업배상책임", "생산물배상책임", "임원배상책임(D&O)", "단체상해", "화재/재산종합", "근로자재해(근재)", "수출보험"] },
  ],
  "원료·첨가제 공급": [
    { key: "material_types", label: "공급 품목", type: "multi",
      options: ["원료의약품(API)", "부형제/첨가제", "식품첨가물", "화장품 원료", "건강기능식품 원료", "배지/시약", "포장재"] },
    { key: "grades", label: "취급 등급", type: "multi",
      options: ["GMP", "USP/EP/KP 등 공정서", "식품등급", "화장품등급", "연구용(RUO)"] },
    { key: "lead_time", label: "평균 납기", type: "text", placeholder: "예: 재고품 3영업일, 수입품 6주" },
  ],
};

// 분야별 카드의 작성률
export function categoryCompleteness(p: Omit<PartnerProfile, "companyId">, category: string): number {
  const fields = EXTRA_FIELDS[category] ?? [];
  if (fields.length === 0) return 100;
  const done = fields.filter((f) => {
    const v = f.column ? p[f.column] : p.extra[f.key];
    return Array.isArray(v) ? v.length > 0 : String(v ?? "").trim().length > 0;
  }).length;
  return Math.round((done / fields.length) * 100);
}

// 프로필이 얼마나 채워졌는지. 파트너에게 동기를 주고, 나중에 추천 순위에도 쓴다.
export function profileCompleteness(p: Omit<PartnerProfile, "companyId">, categories: string[]): number {
  const checks: boolean[] = [
    p.intro.trim().length > 0,
    p.employees !== null,
    p.annualProjects !== null,
    p.certifications.length > 0,
    p.trackRecord.trim().length > 0,
  ];
  const seen = new Set<string>();
  for (const cat of categories) {
    for (const f of EXTRA_FIELDS[cat] ?? []) {
      if (seen.has(f.key)) continue; // CRO·SMO 둘 다면 질환영역은 한 번만 센다
      seen.add(f.key);
      const v = f.column ? p[f.column] : p.extra[f.key];
      checks.push(Array.isArray(v) ? v.length > 0 : String(v ?? "").trim().length > 0);
    }
  }
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

// ── 조회/저장 ────────────────────────────────────────────────

type Row = {
  company_id: string; intro: string | null; therapeutic_areas: string[]; phases: string[];
  regions: string[]; employees: number | null; annual_projects: number | null;
  certifications: string[]; track_record: string | null; extra: Record<string, string | string[]> | null;
  updated_at: string; verified_at: string | null;
};

function toProfile(r: Row): PartnerProfile {
  return {
    companyId: r.company_id,
    intro: r.intro ?? "",
    therapeuticAreas: r.therapeutic_areas ?? [],
    phases: r.phases ?? [],
    regions: r.regions ?? [],
    employees: r.employees,
    annualProjects: r.annual_projects,
    certifications: r.certifications ?? [],
    trackRecord: r.track_record ?? "",
    extra: r.extra ?? {},
    updatedAt: r.updated_at,
    verifiedAt: r.verified_at,
  };
}

const SELECT = "company_id, intro, therapeutic_areas, phases, regions, employees, annual_projects, certifications, track_record, extra, updated_at, verified_at";

export async function getPartnerProfile(companyId: string): Promise<PartnerProfile | null> {
  const { data, error } = await createClient()
    .from("partner_profiles").select(SELECT).eq("company_id", companyId).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toProfile(data as Row) : null;
}

export async function listPartnerProfiles(companyIds: string[]): Promise<Record<string, PartnerProfile>> {
  if (companyIds.length === 0) return {};
  const { data, error } = await createClient()
    .from("partner_profiles").select(SELECT).in("company_id", companyIds);
  if (error) throw new Error(error.message);
  const out: Record<string, PartnerProfile> = {};
  for (const r of (data ?? []) as Row[]) out[r.company_id] = toProfile(r);
  return out;
}

/**
 * 회사소개서가 있는지, 파일명이 무엇인지만 모아 온다.
 *
 * 소개서는 partner_profiles가 아니라 companies에 달려 있다 — 회사 단위
 * 자료라서다. 경로는 가져오지 않는다. 열람은 서버가 자격을 따져 서명
 * 링크로만 내주므로 화면이 경로를 알 이유가 없다.
 */
export async function listProfileDocs(companyIds: string[]): Promise<Record<string, string>> {
  if (companyIds.length === 0) return {};
  const { data, error } = await createClient()
    .from("companies")
    .select("id, profile_doc_name")
    .in("id", companyIds);
  if (error) return {};   // 못 읽어도 화면은 떠야 한다
  const out: Record<string, string> = {};
  for (const r of (data ?? []) as { id: string; profile_doc_name: string | null }[]) {
    if (r.profile_doc_name) out[r.id] = r.profile_doc_name;
  }
  return out;
}

export async function savePartnerProfile(companyId: string, p: Omit<PartnerProfile, "companyId">): Promise<void> {
  const { error } = await createClient().from("partner_profiles").upsert({
    company_id: companyId,
    intro: p.intro.trim() || null,
    therapeutic_areas: p.therapeuticAreas,
    phases: p.phases,
    regions: p.regions,
    employees: p.employees,
    annual_projects: p.annualProjects,
    certifications: p.certifications,
    track_record: p.trackRecord.trim() || null,
    extra: p.extra,
  });
  if (error) throw new Error(error.message);
}

export async function verifyPartnerProfile(companyId: string, verified: boolean): Promise<void> {
  const { error } = await createClient().rpc("admin_verify_partner_profile", {
    p_company_id: companyId, p_verified: verified,
  });
  if (error) throw new Error(error.message);
}
