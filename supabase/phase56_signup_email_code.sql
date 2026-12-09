-- 56단계: 회원가입 이메일 인증
--
-- ▶ 통째로 실행. 여러 번 돌려도 안전하다.
--
-- 지금까지 가입할 때 이메일을 확인하지 않았다(Supabase 「Confirm email」 꺼짐).
-- 오타 난 주소, 남의 주소로도 가입이 됐다. 그러면 승인·제재 안내도 비밀번호
-- 재설정도 엉뚱한 곳으로 간다.
--
-- 정한 것(사용자 결정 2026-12-09)
--   · 새로 가입하는 모든 회원은 이메일로 받은 6자리 인증번호를 넣어야 한다.
--   · 기존 회원은 그대로 둔다.
--   · 무료 메일(gmail, naver 등)도 막지 않는다. 관리자 승인 화면에 표시만 한다.
--
-- Supabase의 확인 링크 방식을 쓰지 않는 이유
--   · 가입 직후 같은 세션으로 사업자등록증을 올린다. 확인 링크를 누르기 전에는
--     세션이 없어 등록증 업로드가 깨진다.
--   · 무료 플랜 기본 메일은 시간당 2~3통이다. 가입이 몰리면 막힌다.
-- 그래서 이메일 찾기(6단계)와 같은 방식으로 서버가 번호를 보내고 확인한다.
-- 확인 기록은 email_verifications(purpose = 'signup')에 남는다.
--
-- 화면만 막으면 가입 API를 직접 부르는 길이 남는다. 계정이 만들어지는 순간
-- (auth.users insert) DB가 확인 기록을 본다. 30분 안에 인증을 마친 주소만
-- 통과하고, 통과하면 그 기록을 써 버린다(한 번 인증으로 계정 하나).
--
-- 운영자 추가(api/admin/operators)는 서버가 서비스 키로 계정을 만든다.
-- 그 경로는 서버가 확인 기록을 직접 넣고 만든다 — 운영자가 직접 추가하는
-- 것 자체가 확인이다.

create or replace function public.require_signup_email_code()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  select id into v_id
  from email_verifications
  where lower(email) = lower(new.email)
    and purpose = 'signup'
    and used_at is not null
    and used_at > now() - interval '30 minutes'
  order by used_at desc
  limit 1;

  if v_id is null then
    raise exception '이메일 인증을 먼저 완료해주세요.'
      using errcode = 'P0001';
  end if;

  -- 써 버린다. 이 가입이 다른 이유로 실패하면 함께 되돌려진다(같은 트랜잭션).
  update email_verifications set purpose = 'signup_used' where id = v_id;
  return new;
end;
$$;
revoke execute on function public.require_signup_email_code() from public, anon, authenticated;

drop trigger if exists auth_users_require_email_code on auth.users;
create trigger auth_users_require_email_code
  before insert on auth.users
  for each row execute function public.require_signup_email_code();

-- ── 확인 ────────────────────────────────────────────────────
-- 적용한 뒤 실제로 가입을 시도해 봐야 한다(43단계).
--   인증 없이 /auth/v1/signup  → 500 "Database error saving new user"
