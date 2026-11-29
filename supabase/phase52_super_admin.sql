-- 52단계: 슈퍼 운영자와 일반 운영자
--
-- ▶ 통째로 실행. 여러 번 돌려도 안전하다.
--
-- 지금까지 운영자끼리 권한이 똑같았다. 새로 들인 운영자도 다른 사람을
-- 운영자로 만들거나, 처음 운영자의 권한을 해제하거나, 회원 계정을 지울 수 있었다.
--
-- 이렇게 나눈다(사용자 결정 2026-11-29).
--   슈퍼 운영자만     운영자 추가·권한 해제, 회원 계정 삭제
--   모든 운영자       그 밖의 일 전부. 운영자의 로그인 이메일·인증번호 주소 변경 포함
--   슈퍼 계정 보호   슈퍼가 아닌 운영자는 슈퍼 운영자 계정의 상태·권한·인증번호
--                    주소·로그인 이메일을 바꿀 수 없다. 이게 열려 있으면 일반 운영자가
--                    슈퍼 계정 주소를 자기 메일로 바꾸고 비밀번호를 재설정해 슈퍼
--                    권한을 가져갈 수 있다 — 등급을 나눈 의미가 없어진다.
--
-- 슈퍼 운영자는 관리자1(contact@sonjobdamd.com)이다.

-- ── 1. 표시와 확인 함수 ──────────────────────────────────────
alter table public.profiles add column if not exists is_super_admin boolean not null default false;

update profiles p
set is_super_admin = true
from auth.users u
where u.id = p.id
  and lower(u.email) = 'contact@sonjobdamd.com'
  and p.is_platform_admin;

-- 운영자 권한이 빠지면 슈퍼 표시도 의미가 없다. 둘 다 있어야 슈퍼다.
create or replace function public.is_super_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_super_admin and is_platform_admin from profiles where id = auth.uid()), false);
$$;
revoke execute on function public.is_super_admin() from public, anon;
grant execute on function public.is_super_admin() to authenticated;

create or replace function public.super_guard()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not is_super_admin() then
    raise exception '슈퍼 운영자만 할 수 있습니다.';
  end if;
end;
$$;
revoke execute on function public.super_guard() from public, anon;
grant execute on function public.super_guard() to authenticated;

-- 관리자 화면이 누가 슈퍼인지 알아야 버튼을 감춘다. 목록 함수(admin_list_users)는
-- 여러 단계에 걸쳐 다시 정의돼 와서 건드리지 않고, 작은 함수를 따로 둔다.
create or replace function public.admin_super_ids()
returns setof uuid language plpgsql stable security definer set search_path = public as $$
begin
  perform admin_guard();
  return query select id from profiles where is_super_admin and is_platform_admin;
end;
$$;
revoke execute on function public.admin_super_ids() from public, anon;
grant execute on function public.admin_super_ids() to authenticated;

-- ── 2. 운영자 권한 주고 뺏기: 슈퍼만 ────────────────────────
create or replace function public.admin_set_platform_admin(
  p_profile_id uuid,
  p_on         boolean,
  p_mfa_email  text default null
)
returns void
language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare
  v_login_email text;
  v_status      text;
  v_mfa         text := lower(trim(coalesce(p_mfa_email, '')));
  v_count       int;
begin
  -- 52단계: 운영자를 들이고 내보내는 일은 슈퍼 운영자만 한다.
  perform super_guard();

  select u.email::text, p.status::text into v_login_email, v_status
  from profiles p join auth.users u on u.id = p.id
  where p.id = p_profile_id;

  if v_login_email is null then
    raise exception '해당 회원을 찾을 수 없습니다.';
  end if;

  if p_on then
    -- 승인되지 않은 회원에게 운영자 권한을 주면, 로그인은 막혀 있는데
    -- 권한만 있는 이상한 상태가 된다.
    if v_status <> 'approved' then
      raise exception '승인된 회원만 운영자로 지정할 수 있습니다.';
    end if;
    if v_mfa = '' then
      raise exception '인증번호를 받을 주소를 입력해주세요.';
    end if;
    -- 로그인 이메일과 같으면 2단계 인증이 아니다. 그 메일함 하나만
    -- 뚫려도 비밀번호 재설정과 인증번호 수신이 함께 된다.
    if v_mfa = lower(v_login_email) then
      raise exception '인증번호 주소는 로그인 이메일과 달라야 합니다.';
    end if;

    update profiles
    set is_platform_admin = true, mfa_email = v_mfa
    where id = p_profile_id;
  else
    -- 스스로 권한을 내려놓으면 그 즉시 관리자 화면에서 쫓겨나고,
    -- 되돌릴 방법도 없다.
    if p_profile_id = auth.uid() then
      raise exception '자기 자신의 운영자 권한은 해제할 수 없습니다.';
    end if;
    select count(*) into v_count from profiles where is_platform_admin;
    if v_count <= 1 then
      raise exception '마지막 운영자는 해제할 수 없습니다.';
    end if;

    update profiles
    set is_platform_admin = false, mfa_email = null
    where id = p_profile_id;

    -- 권한을 뺐으면 살아 있는 세션도 끊는다. 다음 요청부터 막힌다.
    delete from admin_mfa_sessions where profile_id = p_profile_id;
  end if;
end;
$$;

-- ── 3. 회원 계정 삭제: 슈퍼만 ───────────────────────────────
create or replace function public.admin_delete_user(p_target uuid)
returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  perform super_guard();
  if p_target = auth.uid() then
    raise exception '본인 계정은 여기서 지울 수 없습니다.';
  end if;
  delete from auth.users where id = p_target;
end;
$$;

-- ── 4. 슈퍼 계정 보호 ───────────────────────────────────────
-- 기능마다 따로 막지 않고 회원 정보 표 한 곳에서 막는다. 제재, 승인 상태 변경,
-- 인증번호 주소 변경 — 어느 기능으로 들어와도 여기를 지난다. 나중에 생기는
-- 기능도 마찬가지다.
--
-- 서버(서비스 키)와 SQL Editor는 로그인한 사람이 없어 auth.uid()가 비어 있다.
-- 그 경로는 서버 코드가 따로 검사하므로 여기서는 통과시킨다.
create or replace function public.protect_super_admin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or is_super_admin() then
    return new;
  end if;
  if new.is_super_admin is distinct from old.is_super_admin then
    raise exception '슈퍼 운영자 표시는 슈퍼 운영자만 바꿀 수 있습니다.';
  end if;
  if old.is_super_admin and (
       new.status            is distinct from old.status
    or new.is_platform_admin is distinct from old.is_platform_admin
    or new.mfa_email         is distinct from old.mfa_email
  ) then
    raise exception '슈퍼 운영자 계정은 슈퍼 운영자만 바꿀 수 있습니다.';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_super on public.profiles;
create trigger profiles_protect_super
  before update on public.profiles
  for each row execute function public.protect_super_admin();

-- ── 확인 ────────────────────────────────────────────────────
-- 적용한 뒤 일반 운영자 권한으로 실제로 불러 봐야 한다(43단계).
--   select p.name, p.member_code, p.is_super_admin from profiles p where p.is_platform_admin;
--   -- 관리자1만 true여야 한다
