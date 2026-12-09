-- 54단계: 의뢰서의 "매칭 확정 후 공개" 칸
--
-- ▶ 통째로 실행. 여러 번 돌려도 안전하다.
--
-- 의뢰서에 적은 내용은 매칭 전에도 그 분야 파트너사 모두에게 보인다
-- (requests.description, form_data). 그런데 몇 칸은 적는 순간 의뢰사가
-- 드러난다.
--   소모품 공급   임상코드번호(코드만으로 의뢰사를 찾는다), 해당 기관, 배송 장소
--   기업보험      실시기관명
-- 이 칸들은 requests에 넣지 않고 여기 따로 둔다. 읽는 사람은 셋뿐이다.
--   · 의뢰를 올린 회사(수정 화면 복원)
--   · 운영자
--   · 최종 매칭된 파트너사 — 연락처가 열리는 조건과 같다(16단계 get_match_contact)
--
-- 기업보험의 사업자등록번호는 여기로 옮기지 않는다. 보험사가 견적을 내려면
-- 필요한 정보라 매칭 전에 보여야 한다. 대신 화면에 그렇다고 알린다.
-- 주민등록번호는 받지 않는다(사용자 결정 2026-12-09). 법령 근거 없이 수집할
-- 수 없는 정보다(개인정보보호법 제24조의2). 개인 계약자의 번호는 매칭 후
-- 보험사가 직접 받는다.
--
-- 표에 직접 읽고 쓰는 권한은 주지 않는다. 아래 두 함수로만 다룬다.

create table if not exists public.request_private (
  request_id uuid primary key references public.requests on delete cascade,
  data       jsonb  not null default '{}'::jsonb,  -- 폼 값(수정 화면 복원용)
  lines      text[] not null default '{}',         -- "라벨: 값" 줄(매칭 후 보여줄 것)
  updated_at timestamptz not null default now()
);
alter table public.request_private enable row level security;
revoke all on public.request_private from anon, authenticated;

-- ── 저장: 의뢰를 올린 회사만 ────────────────────────────────
create or replace function public.save_request_private(p_request_id uuid, p_data jsonb, p_lines text[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from requests r
    where r.id = p_request_id and r.company_id = current_company_id()
  ) then
    raise exception '우리 회사 의뢰가 아닙니다.';
  end if;
  if coalesce(array_length(p_lines, 1), 0) = 0
     and coalesce(p_data, '{}'::jsonb) = '{}'::jsonb then
    delete from request_private where request_id = p_request_id;
    return;
  end if;
  insert into request_private (request_id, data, lines, updated_at)
  values (p_request_id, coalesce(p_data, '{}'::jsonb), coalesce(p_lines, '{}'), now())
  on conflict (request_id) do update
    set data = excluded.data, lines = excluded.lines, updated_at = now();
end;
$$;
revoke execute on function public.save_request_private(uuid, jsonb, text[]) from public, anon;
grant execute on function public.save_request_private(uuid, jsonb, text[]) to authenticated;

-- ── 읽기 ────────────────────────────────────────────────────
-- 의뢰사·운영자는 data와 lines를, 매칭된 파트너사는 lines만 받는다.
create or replace function public.get_request_private(p_request_id uuid)
returns table (data jsonb, lines text[])
language plpgsql stable security definer set search_path = public as $$
declare
  v_req requests%rowtype;
begin
  select * into v_req from requests where id = p_request_id;
  if not found then return; end if;

  if v_req.company_id = current_company_id() or is_platform_admin() then
    return query select rp.data, rp.lines from request_private rp where rp.request_id = p_request_id;
    return;
  end if;

  if v_req.status in ('matched', 'completed') and exists (
    select 1 from quotes q
    where q.request_id = p_request_id
      and q.status = 'accepted'
      and q.company_id = current_company_id()
  ) then
    return query select null::jsonb, rp.lines from request_private rp where rp.request_id = p_request_id;
  end if;
end;
$$;
revoke execute on function public.get_request_private(uuid) from public, anon;
grant execute on function public.get_request_private(uuid) to authenticated;

-- ── 확인 ────────────────────────────────────────────────────
-- 적용한 뒤 실제로 불러 봐야 한다(43단계).
--   파트너사로  select * from request_private;                  → 권한 없음
--   파트너사로  select * from get_request_private('<의뢰 id>');  → 매칭 전이면 빈 결과
