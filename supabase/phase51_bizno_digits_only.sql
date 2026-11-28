-- 51단계: 사업자등록번호를 숫자만으로 통일한다
--
-- ▶ 통째로 실행. 여러 번 돌려도 안전하다.
--
-- 사업자등록번호를 다루는 곳마다 형식이 달랐다.
--   회원가입 트리거(40단계 이후)   숫자만으로 찾고, 숫자만으로 만든다
--   파트너사 초대(29단계)          하이픈을 넣어 만들고, 하이픈으로 중복을 본다
--   저장된 값                      10월 초까지 하이픈, 그 뒤 숫자만
--
-- 그래서 하이픈으로 저장된 회사에 초대받은 사람은 그 회사를 못 찾고, 같은
-- 번호로 새 회사를 하나 더 만들었다. 운영자 추가(2026-11-28)에서 실제로
-- 일어났다 — 유승오 운영자가 손잡다메디칼이 아니라 「5018703457」이라는 새
-- 회사의 첫 멤버로, 승인 대기 상태로 들어갔다.
--
-- 순서가 중요하다. 중복 회사를 먼저 정리해야 형식을 통일할 수 있다. 같은
-- 번호가 두 줄이면 숫자만으로 바꾸는 순간 유일성 제약에 걸린다.

-- ── 1. 운영자 추가로 생긴 중복 회사 정리 ─────────────────────
-- 운영자 계정을 손잡다메디칼로 옮기고 승인 상태로 바꾼다(사용자 확인을 받았다).
-- 손잡다메디칼의 회사 담당 관리자는 관리자1이므로 옮겨 오는 쪽은 끈다.
--
-- 두 번째로 돌릴 때는 손잡다메디칼이 이미 숫자만으로 바뀌어 하이픈 번호로
-- 찾아지지 않는다. 그때는 아무것도 하지 않는다 — 그러지 않으면 손잡다메디칼
-- 자체를 「숫자만 번호를 가진 중복 회사」로 착각해 지울 수 있다.
do $$
declare
  v_good uuid;
  v_bad  uuid;
  v_n    int;
begin
  select id into v_good from companies where business_number = '501-87-03457';
  if v_good is null then
    raise notice '이미 정리됐다. 건너뛴다.';
    return;
  end if;

  select id into v_bad from companies where business_number = '5018703457';
  if v_bad is null then
    raise notice '중복 회사가 없다. 건너뛴다.';
    return;
  end if;

  select count(*) into v_n from profiles where company_id = v_bad and not is_platform_admin;
  if v_n > 0 then
    raise exception '중복 회사에 운영자가 아닌 멤버가 % 명 있다. 손으로 확인해야 한다.', v_n;
  end if;

  update profiles
  set company_id = v_good, status = 'approved', is_company_admin = false
  where company_id = v_bad and is_platform_admin;

  -- 쓰이지 않고 남은 운영자 초대(트리거가 회사를 못 찾아 그대로 남았다)
  delete from company_invites i
  where i.company_id = v_good
    and i.accepted_at is null
    and exists (
      select 1 from auth.users u join profiles p on p.id = u.id
      where lower(u.email) = lower(i.email) and p.is_platform_admin
    );

  delete from companies where id = v_bad;
end $$;

-- ── 2. 앞으로 들어오는 번호는 DB가 숫자만 남긴다 ─────────────
-- 가입, 파트너사 초대, 관리자 수정, 회사정보 변경 승인 — 어느 길로 들어와도
-- 여기서 한 번 거른다. 길마다 따로 고치면 다음에 생기는 길에서 또 샌다.
create or replace function public.companies_normalize_bizno()
returns trigger language plpgsql as $$
begin
  new.business_number := regexp_replace(coalesce(new.business_number, ''), '\D', '', 'g');
  return new;
end;
$$;

drop trigger if exists companies_normalize_bizno on public.companies;
create trigger companies_normalize_bizno
  before insert or update of business_number on public.companies
  for each row execute function public.companies_normalize_bizno();

-- ── 3. 이미 저장된 번호를 숫자만으로 ─────────────────────────
update companies
set business_number = regexp_replace(business_number, '\D', '', 'g')
where business_number ~ '\D';

-- ── 4. 파트너사 초대: 숫자로 만들고 숫자로 중복을 본다 ───────
create or replace function public.admin_invite_partner(
  p_company_name    text,
  p_business_number text,
  p_email           text,
  p_categories      text[]
)
returns table (invite_token text, new_company_id uuid)
language plpgsql security definer set search_path = public as $$
declare
  v_company_id uuid;
  v_token      text;
  v_digits     text := regexp_replace(coalesce(p_business_number, ''), '[^0-9]', '', 'g');
  v_biz        text;
  v_email      text := lower(trim(coalesce(p_email, '')));
begin
  if not is_platform_admin() then
    raise exception '운영자만 할 수 있습니다.';
  end if;

  if coalesce(trim(p_company_name), '') = '' then
    raise exception '회사명을 입력해주세요.';
  end if;
  if char_length(v_digits) <> 10 then
    raise exception '사업자등록번호 10자리를 정확히 입력해주세요.';
  end if;
  if v_email = '' or v_email not like '%@%' then
    raise exception '담당자 이메일을 정확히 입력해주세요.';
  end if;
  if coalesce(array_length(p_categories, 1), 0) = 0 then
    raise exception '분야를 하나 이상 선택해주세요.';
  end if;

  -- 51단계: 사업자등록번호는 숫자만 저장한다. 전에는 여기서 하이픈을 넣어
  -- 회사를 만들었고, 가입 트리거는 숫자만으로 찾아서 초대받은 사람이 그 회사에
  -- 붙지 못하고 같은 번호로 새 회사를 만들었다.
  v_biz := v_digits;

  if exists (select 1 from companies where business_number = v_biz) then
    raise exception '이미 등록된 사업자등록번호입니다.';
  end if;
  if exists (select 1 from auth.users u where lower(u.email) = v_email) then
    raise exception '이미 가입된 이메일입니다. 다른 주소로 초대해주세요.';
  end if;

  insert into companies (business_number, name)
  values (v_biz, trim(p_company_name))
  returning id into v_company_id;

  -- 역할과 분야는 운영자가 정한 대로 가되, 승인은 거친다.
  insert into company_invites (company_id, email, invited_by, roles, partner_categories, auto_approve)
  values (v_company_id, v_email, auth.uid(), array['partner'], p_categories, false)
  returning company_invites.token into v_token;

  return query select v_token, v_company_id;
end;
$$;

-- ── 5. 관리자 회사 정보 수정: 입력도 숫자로 바꿔서 비교한다 ──
-- 전에는 입력한 그대로 비교해서, 같은 번호를 하이픈만 넣어 다시 적어도
-- 「바뀌었다」고 보고 국세청 검증 기록을 지웠다. 중복 확인도 빗나갔다.
create or replace function public.admin_update_company(
  p_company_id      uuid,
  p_name            text default null,
  p_business_number text default null,
  p_address         text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_old companies;
  v_new text := nullif(regexp_replace(coalesce(p_business_number, ''), '\D', '', 'g'), '');
begin
  perform admin_guard();

  select * into v_old from companies where id = p_company_id;
  if v_old.id is null then
    raise exception '회사를 찾을 수 없습니다.';
  end if;

  if v_new is not null and v_new <> v_old.business_number
     and exists (select 1 from companies where business_number = v_new) then
    raise exception '이미 다른 회사가 쓰고 있는 사업자등록번호입니다.';
  end if;

  update companies set
    name            = coalesce(nullif(trim(p_name), ''), name),
    business_number = coalesce(v_new, business_number),
    address         = coalesce(p_address, address),
    verified_at     = case when v_new is not null and v_new <> v_old.business_number
                           then null else verified_at end
  where id = p_company_id;
end;
$$;

revoke all on function public.admin_update_company from public;
grant execute on function public.admin_update_company to authenticated;

-- ── 확인 ────────────────────────────────────────────────────
-- 하이픈이 남은 번호 (0줄이어야 한다):
--   select name, business_number from companies where business_number ~ '\D';
--
-- 같은 번호의 회사 (0줄이어야 한다):
--   select business_number, count(*) from companies group by 1 having count(*) > 1;
--
-- 운영자가 손잡다메디칼에 붙었는지:
--   select p.name, p.status, c.name from profiles p join companies c on c.id = p.company_id
--    where p.is_platform_admin;
