import { createClient } from "@/lib/supabase/client";
import type { PartnerProfile } from "@/lib/data/partnerProfiles";

// 파트너사 홍보 페이지(53단계).
//
// 누가 무엇을 보는지는 DB 함수가 정한다. 의뢰사 회원과 운영자만 목록을 보고,
// 파트너사는 자기 회사 페이지만 미리 본다. 연락처는 어디에도 없다.

export interface PartnerPageSummary {
  companyId: string;
  name: string;
  logoPath: string | null;
  categories: string[];
  intro: string;
  therapeuticAreas: string[];
  phases: string[];
  certifications: string[];
  employees: number | null;
  annualProjects: number | null;
}

export interface PartnerPage {
  companyId: string;
  name: string;
  logoPath: string | null;
  categories: string[];
  profile: PartnerProfile;
  publicRequested: boolean;
  live: boolean;
}

type ListRow = {
  company_id: string; name: string; logo_path: string | null; categories: string[] | null;
  intro: string | null; therapeutic_areas: string[] | null; phases: string[] | null;
  certifications: string[] | null; employees: number | null; annual_projects: number | null;
};

export async function listPartnerPages(): Promise<PartnerPageSummary[]> {
  const { data, error } = await createClient().rpc("list_partner_pages");
  if (error) throw new Error(error.message);
  return ((data ?? []) as ListRow[]).map((r) => ({
    companyId: r.company_id,
    name: r.name,
    logoPath: r.logo_path,
    categories: r.categories ?? [],
    intro: r.intro ?? "",
    therapeuticAreas: r.therapeutic_areas ?? [],
    phases: r.phases ?? [],
    certifications: r.certifications ?? [],
    employees: r.employees,
    annualProjects: r.annual_projects,
  }));
}

type PageRow = ListRow & {
  regions: string[] | null; track_record: string | null;
  extra: Record<string, string | string[]> | null; verified_at: string | null;
  public_requested: boolean; live: boolean;
};

// 볼 수 없거나 없는 회사면 null.
export async function getPartnerPage(companyId: string): Promise<PartnerPage | null> {
  const { data, error } = await createClient().rpc("get_partner_page", { p_company_id: companyId });
  if (error) throw new Error(error.message);
  const r = ((data ?? []) as PageRow[])[0];
  if (!r) return null;
  return {
    companyId: r.company_id,
    name: r.name,
    logoPath: r.logo_path,
    categories: r.categories ?? [],
    publicRequested: r.public_requested,
    live: r.live,
    profile: {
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
      verifiedAt: r.verified_at,
    },
  };
}

// 견적 카드에서 회사명을 페이지 링크로 걸지 정한다. 함수가 아직 없으면(53단계
// 전) 빈 목록 — 링크만 안 걸릴 뿐 화면은 그대로다.
export async function listLivePartnerIds(ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const { data, error } = await createClient().rpc("live_partner_ids", { p_ids: ids });
  if (error) return new Set();
  return new Set(((data ?? []) as unknown[]).map(String));
}

// 파트너사가 공개 신청을 켜고 끈다. 프로필을 한 번도 저장하지 않았으면 행이
// 없어 바꿀 것이 없다 — 화면이 먼저 작성하게 한다.
export async function setPublicRequested(companyId: string, on: boolean): Promise<void> {
  const { data, error } = await createClient()
    .from("partner_profiles")
    .update({ public_requested: on })
    .eq("company_id", companyId)
    .select("company_id");
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) throw new Error("회사 역량을 먼저 저장해주세요.");
}

export async function getPublicRequested(companyId: string): Promise<boolean> {
  const { data, error } = await createClient()
    .from("partner_profiles")
    .select("public_requested")
    .eq("company_id", companyId)
    .maybeSingle();
  if (error) return false;
  return Boolean((data as { public_requested?: boolean } | null)?.public_requested);
}

// 운영자: 공개를 신청했는데 아직 확인하지 않은 곳.
export interface PublishRequest { companyId: string; name: string; updatedAt: string }
export async function listPublishRequests(): Promise<PublishRequest[]> {
  const { data, error } = await createClient()
    .from("partner_profiles")
    .select("company_id, updated_at, companies(name)")
    .eq("public_requested", true)
    .is("verified_at", null)
    .order("updated_at", { ascending: true });
  if (error) return [];
  return ((data ?? []) as unknown as { company_id: string; updated_at: string; companies: { name: string } | null }[])
    .map((r) => ({ companyId: r.company_id, name: r.companies?.name ?? "(회사 없음)", updatedAt: r.updated_at }));
}
