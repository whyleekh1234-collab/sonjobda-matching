-- 53단계: 파트너사 홍보 페이지
--
-- ▶ 통째로 실행. 여러 번 돌려도 안전하다.
--
-- 지금까지 의뢰사는 견적을 받은 뒤에야 파트너사를 알 수 있었다. 둘러보고
-- 고를 자리가 없었다. 파트너사가 스스로 회사를 알리는 페이지를 둔다.
--
-- 정한 것(사용자 결정 2026-12-01)
--   누가 보나      의뢰사 회원(승인된)과 운영자. 파트너사끼리는 서로 못 본다 —
--                  경쟁사에 역량과 실적이 그대로 보이게 하지 않는다.
--                  자기 회사 페이지는 공개 전에도 미리 볼 수 있다.
--   무엇을         회사 역량(partner_profiles)에 회사명·로고·분야를 더한 것.
--                  연락처·담당자는 넣지 않는다. 최종 매칭 전 연락처 비공개
--                  규칙(정책 제5조, 14·17단계)이 그대로다.
--                  회사소개서도 지금처럼 견적을 받은 의뢰사에게만 연다(26단계).
--   언제 공개      파트너사가 공개를 신청하고, 운영자가 확인(verified_at)해야
--                  보인다. 내용을 고치면 확인이 풀리므로(12단계 트리거) 다시
--                  확인받기 전까지 페이지가 내려간다 — 확인하지 않은 문구가
--                  나가지 않게 한다.
--
-- companies는 14단계에서 "견적을 낸 회사만" 보이게 잠겨 있다. 그 정책은 그대로
-- 두고, 공개된 파트너사의 필요한 칸만 내주는 함수를 따로 둔다.

-- ── 1. 공개 신청 표시 ───────────────────────────────────────
alter table public.partner_profiles
  add column if not exists public_requested boolean not null default false;

-- 파트너사가 직접 켜고 끈다. 12단계의 컬럼 권한 목록에 더한다.
grant insert (public_requested) on public.partner_profiles to authenticated;
grant update (public_requested) on public.partner_profiles to authenticated;

-- ── 2. 볼 수 있는 사람 ──────────────────────────────────────
create or replace function public.can_browse_partners()
returns boolean language sql stable security definer set search_path = public as $$
  select is_platform_admin() or (is_approved() and i_am_client());
$$;
revoke execute on function public.can_browse_partners() from public, anon;
grant execute on function public.can_browse_partners() to authenticated;

-- 공개 중인가. 신청했고, 운영자가 확인했고, 승인된 파트너 회원이 남아 있어야
-- 한다 — 모두 탈퇴·정지된 회사가 목록에 남아 있으면 안 된다.
create or replace function public.partner_page_live(p_company_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from partner_profiles pp
    where pp.company_id = p_company_id
      and pp.public_requested
      and pp.verified_at is not null
  ) and exists (
    select 1 from profiles p
    where p.company_id = p_company_id
      and 'partner' = any (p.roles)
      and p.status = 'approved'
  );
$$;
revoke execute on function public.partner_page_live(uuid) from public, anon;
grant execute on function public.partner_page_live(uuid) to authenticated;

-- ── 3. 목록 ─────────────────────────────────────────────────
drop function if exists public.list_partner_pages();
create function public.list_partner_pages()
returns table (
  company_id        uuid,
  name              text,
  logo_path         text,
  categories        text[],
  intro             text,
  therapeutic_areas text[],
  phases            text[],
  certifications    text[],
  employees         int,
  annual_projects   int
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not can_browse_partners() then
    return;   -- 파트너사 회원이면 빈 목록
  end if;
  return query
    select c.id, c.name::text, c.logo_path, company_partner_categories(c.id),
           pp.intro, pp.therapeutic_areas, pp.phases, pp.certifications,
           pp.employees, pp.annual_projects
    from partner_profiles pp
    join companies c on c.id = pp.company_id
    where partner_page_live(c.id)
    order by pp.verified_at desc;
end;
$$;
revoke execute on function public.list_partner_pages() from public, anon;
grant execute on function public.list_partner_pages() to authenticated;

-- ── 4. 한 곳 ────────────────────────────────────────────────
-- 공개된 곳은 볼 수 있는 사람에게, 자기 회사는 공개 전에도(미리보기).
drop function if exists public.get_partner_page(uuid);
create function public.get_partner_page(p_company_id uuid)
returns table (
  company_id        uuid,
  name              text,
  logo_path         text,
  categories        text[],
  intro             text,
  therapeutic_areas text[],
  phases            text[],
  regions           text[],
  certifications    text[],
  employees         int,
  annual_projects   int,
  track_record      text,
  extra             jsonb,
  verified_at       timestamptz,
  public_requested  boolean,
  live              boolean
)
language plpgsql stable security definer set search_path = public as $$
declare
  v_live boolean := partner_page_live(p_company_id);
begin
  if not (p_company_id = current_company_id()
          or is_platform_admin()
          or (v_live and can_browse_partners())) then
    return;
  end if;
  return query
    select c.id, c.name::text, c.logo_path, company_partner_categories(c.id),
           pp.intro, pp.therapeutic_areas, pp.phases, pp.regions, pp.certifications,
           pp.employees, pp.annual_projects, pp.track_record, pp.extra,
           pp.verified_at, pp.public_requested, v_live
    from companies c
    join partner_profiles pp on pp.company_id = c.id
    where c.id = p_company_id;
end;
$$;
revoke execute on function public.get_partner_page(uuid) from public, anon;
grant execute on function public.get_partner_page(uuid) to authenticated;

-- 공개 중인 회사 id만. 견적 카드에서 회사명을 링크로 걸지 정할 때 쓴다.
drop function if exists public.live_partner_ids(uuid[]);
create function public.live_partner_ids(p_ids uuid[])
returns setof uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if not can_browse_partners() then
    return;
  end if;
  return query select x from unnest(p_ids) as x where partner_page_live(x);
end;
$$;
revoke execute on function public.live_partner_ids(uuid[]) from public, anon;
grant execute on function public.live_partner_ids(uuid[]) to authenticated;

-- ── 확인 ────────────────────────────────────────────────────
-- 적용한 뒤 실제로 불러 봐야 한다(43단계).
--   의뢰사 회원으로   select * from list_partner_pages();   → 공개된 곳만
--   파트너 전용 회원  select * from list_partner_pages();   → 빈 목록
