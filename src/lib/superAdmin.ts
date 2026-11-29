import type { SupabaseClient } from "@supabase/supabase-js";

// 슈퍼 운영자인가(52단계). 서버 라우트가 서비스 키로 확인할 때 쓴다.
//
// profiles.is_super_admin 칸이 아직 없으면(52단계 SQL을 돌리기 전) 등급이 없던
// 때처럼 운영자 모두를 슈퍼로 본다. 코드가 먼저 배포되는 사이에 처음 운영자까지
// 운영자 추가 같은 일을 못 하게 되면 안 된다.
export async function isSuperAdmin(admin: SupabaseClient, profileId: string): Promise<boolean> {
  const { data, error } = await admin
    .from("profiles")
    .select("is_platform_admin, is_super_admin")
    .eq("id", profileId)
    .maybeSingle();
  if (error) {
    if (/is_super_admin/.test(error.message)) {
      const { data: p } = await admin.from("profiles").select("is_platform_admin").eq("id", profileId).maybeSingle();
      return Boolean(p?.is_platform_admin);
    }
    return false;
  }
  return Boolean(data?.is_platform_admin && data?.is_super_admin);
}

// 대상 계정이 슈퍼 운영자인가. 칸이 없으면 아무도 슈퍼가 아니다(등급이 없던 때).
export async function targetIsSuperAdmin(admin: SupabaseClient, profileId: string): Promise<boolean> {
  const { data, error } = await admin
    .from("profiles")
    .select("is_platform_admin, is_super_admin")
    .eq("id", profileId)
    .maybeSingle();
  if (error) return false;
  return Boolean(data?.is_platform_admin && data?.is_super_admin);
}
