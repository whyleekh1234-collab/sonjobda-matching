-- 49단계: 의뢰는 의뢰사만 올린다
--
-- ▶ 통째로 실행. 여러 번 돌려도 안전하다.
--
-- 운영정책 제3조 ①은 「의뢰사는 승인된 회원에 한하여 의뢰를 등록할 수
-- 있다」고 적고 있다. 그런데 등록 권한(requests_insert_own_company)은
-- 「승인된 회원이고 자기 회사 의뢰인가」만 보고 의뢰사인지는 보지 않았다.
--
-- 그래서 파트너사로만 가입한 회원도 메인 화면 분야 카드를 눌러 의뢰를
-- 올릴 수 있었다. 올린 뒤에는 볼 곳이 없었다 — 의뢰를 관리하는 화면은
-- 의뢰사 모드에서만 열리고, 파트너사 전용 회원은 의뢰사 모드로 바꿀 수 없다.
-- 견적이 들어와도 아무도 모르는 의뢰가 생긴다.
--
-- 화면에서도 막았지만 그것만으로는 안 된다. 주소를 직접 치거나 API로
-- 넣으면 그대로 들어온다. 그래서 등록 권한 자체에 조건을 넣는다.
--
-- 의뢰사와 파트너사를 겸하는 회원은 그대로 올릴 수 있다. 자기가 파트너사로
-- 등록한 분야를 막는 이해상충 제한(11단계 트리거)은 따로 돈다.

create or replace function public.i_am_client()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select 'client' = any (roles) from profiles where id = auth.uid()), false);
$$;
-- 남의 역할을 묻는 함수가 아니다. 자기 자신만 본다. 그래도 기본 PUBLIC
-- 실행 권한은 떼고 로그인한 회원에게만 준다.
revoke execute on function public.i_am_client() from public, anon;
grant execute on function public.i_am_client() to authenticated;

drop policy if exists requests_insert_own_company on requests;
create policy requests_insert_own_company on requests
  for insert to authenticated
  with check (
    is_approved()
    and i_am_client()
    and company_id = current_company_id()
    and created_by = auth.uid()
  );

-- ── 확인 ────────────────────────────────────────────────────
-- 적용한 뒤 실제로 넣어 봐야 한다. "Success"는 정책이 의도대로 돈다는
-- 뜻이 아니다(43단계).
--   파트너사 전용 계정으로 넣으면 → new row violates row-level security policy
--   의뢰사 계정으로 넣으면        → 들어간다
--
-- 지금 파트너사 전용 회원이 올려 둔 의뢰가 있는지:
--
--   select r.request_code, r.title, r.status, c.name
--     from requests r
--     join companies c on c.id = r.company_id
--    where not exists (
--            select 1 from profiles p
--             where p.id = r.created_by and 'client' = any (p.roles));
