-- 50단계: 운영자 추가가 막혀 있던 것을 푼다
--
-- ▶ 통째로 실행. 여러 번 돌려도 안전하다.
--
-- 관리자 화면의 「운영자 추가」는 사업자등록번호 없이 로그인 계정을 만든다.
-- 운영자는 회원이 아니기 때문이다. 그때 가입 트리거(handle_new_user)가
-- 일찍 빠져나가야 서버가 프로필을 직접 넣을 수 있다.
--
-- 그런데 40단계부터 트리거가 사업자등록번호가 없으면 빠져나가지 않고
-- 「사업자등록번호가 올바르지 않습니다」로 막는다. 그래서 운영자 계정이
-- 첫 단계에서 만들어지지 않았다. 관리자 화면은 이유를 가리고 「계정을
-- 만들지 못했습니다」만 보여 줬다.
--
-- 고친 것은 맨 앞 한 줄이다. 서버가 붙인 표시(app_metadata.skip_profile)가
-- 있으면 지나간다. 나머지 본문은 42단계 그대로다.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meta            jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_business_number text;
  v_company_name    text;
  v_company_id      uuid;
  v_is_new_company  boolean := false;
  v_is_first_member boolean;
  v_name            text;
  v_roles           text[] := '{}';
  v_categories      text[] := '{}';
  v_active_role     text;
  v_status          user_status := 'pending';
  v_token           text := nullif(trim(coalesce(v_meta->>'invite_token', '')), '');
  v_invite          company_invites;
  v_org_type        text;
  v_has_members     boolean;
  v_max_categories  constant int := 3;
begin
  -- 운영자 계정(50단계). 관리자 화면에서 만드는 운영자는 회원이 아니라
  -- 사업자등록번호가 없다. 그 계정은 서버가 서비스 키로 만들면서
  -- app_metadata에 skip_profile을 붙이고, 프로필은 서버가 직접 넣는다.
  --
  -- app_metadata는 회원가입 화면이나 공개 API로는 쓸 수 없는 칸이다.
  -- 일반 가입자가 이 표시를 흉내 내서 아래 검사를 건너뛸 수 없다.
  if coalesce((new.raw_app_meta_data->>'skip_profile')::boolean, false) then
    return new;
  end if;

  v_business_number := regexp_replace(coalesce(v_meta->>'business_number', ''), '\D', '', 'g');
  if length(v_business_number) <> 10 then
    raise exception '사업자등록번호가 올바르지 않습니다.';
  end if;

  v_name := nullif(trim(coalesce(v_meta->>'name', '')), '');
  if v_name is null then
    raise exception '담당자 이름이 필요합니다.';
  end if;

  -- company_name이 먼저다. 화면이 보내는 이름이 그것이다.
  v_company_name := coalesce(
    nullif(trim(coalesce(v_meta->>'company_name', '')), ''),
    nullif(trim(coalesce(v_meta->>'company', '')), '')
  );

  v_org_type := nullif(trim(coalesce(v_meta->>'org_type', '')), '');
  if v_org_type is null or v_org_type not in ('company', 'hospital') then
    v_org_type := 'company';
  end if;

  if jsonb_typeof(v_meta->'roles') = 'array' then
    v_roles := array(select jsonb_array_elements_text(v_meta->'roles'));
  end if;
  if cardinality(v_roles) = 0 then
    v_roles := array['client'];
  end if;

  if v_org_type = 'hospital' then
    v_roles := array['client'];
  end if;

  if jsonb_typeof(v_meta->'partner_categories') = 'array' then
    v_categories := array(select jsonb_array_elements_text(v_meta->'partner_categories'));
  end if;
  if v_org_type = 'hospital' then
    v_categories := '{}';
  end if;

  select id into v_company_id from companies where business_number = v_business_number;

  if v_company_id is null then
    insert into companies (business_number, name, address, org_type)
    values (
      v_business_number,
      coalesce(v_company_name, v_business_number),
      nullif(trim(coalesce(v_meta->>'address', '')), ''),
      v_org_type
    )
    returning id into v_company_id;
    v_is_new_company := true;
  else
    select exists (select 1 from profiles where company_id = v_company_id)
      into v_has_members;

    if v_has_members then
      select * into v_invite
      from company_invites
      where token = v_token
        and company_id = v_company_id
        and lower(email) = lower(new.email)
        and accepted_at is null
        and expires_at > now();

      if v_invite.id is null then
        raise exception '이미 등록된 사업자등록번호입니다. 회사 담당자에게 초대를 요청해주세요.';
      end if;

      if v_invite.roles is not null and cardinality(v_invite.roles) > 0 then
        v_roles := v_invite.roles;
        v_categories := coalesce(v_invite.partner_categories, '{}');
      end if;

      if v_invite.auto_approve then
        v_status := 'approved';
      end if;

      update company_invites set accepted_at = now() where id = v_invite.id;
    else
      -- 멤버가 없는 빈 회사를 다시 쓴다(40단계). 이름이 번호로 들어가
      -- 있던 회사라면 이번에 제대로 된 이름으로 덮인다.
      update companies
      set name     = coalesce(v_company_name, name),
          address  = coalesce(nullif(trim(coalesce(v_meta->>'address', '')), ''), address),
          org_type = v_org_type
      where id = v_company_id;
    end if;
  end if;

  if cardinality(v_categories) > v_max_categories then
    v_categories := v_categories[1:v_max_categories];
  end if;

  v_active_role := nullif(trim(coalesce(v_meta->>'active_role', '')), '');
  if v_active_role is null or not (v_active_role = any (v_roles)) then
    v_active_role := v_roles[1];
  end if;

  v_is_first_member := v_is_new_company
    or not exists (select 1 from profiles where company_id = v_company_id);

  insert into profiles (
    id, company_id, name, phone, roles, active_role, partner_categories, is_company_admin,
    status, marketing_consent, marketing_consent_at
  ) values (
    new.id, v_company_id, v_name,
    nullif(trim(coalesce(v_meta->>'phone', '')), ''),
    v_roles, v_active_role, v_categories, v_is_first_member,
    v_status,
    coalesce((v_meta->>'marketing_consent')::boolean, false),
    case when coalesce((v_meta->>'marketing_consent')::boolean, false) then now() end
  );

  return new;
end;
$$;

-- ── 확인 ────────────────────────────────────────────────────
-- 적용한 뒤 실제로 계정을 만들어 봐야 한다. "Success"는 트리거가 의도대로
-- 돈다는 뜻이 아니다(43단계).
--   표시 없이, 사업자번호 없이 만들면 → 사업자등록번호가 올바르지 않습니다 (그대로)
--   표시를 붙여 만들면              → 계정만 생기고 프로필은 안 생긴다
--   일반 회원가입                    → 지금처럼 회사·프로필이 생긴다
