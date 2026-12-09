-- 55단계: 의뢰서 첨부파일 — 저장하고, 매칭 확정 후에만 연다
--
-- ▶ 통째로 실행. 여러 번 돌려도 안전하다.
--   54단계를 아직 안 돌렸으면 이것만 돌려도 된다(54단계 내용을 다 포함한다).
--
-- 의뢰서의 「관련 파일 첨부」는 화면에서 파일을 고르기만 하고 어디에도
-- 저장하지 않았다. 기업보험(임상시험)은 첨부가 필수인데 파일이 그대로
-- 사라졌다.
--
-- 저장하되 매칭 전에는 아무도 열 수 없다(사용자 결정 2026-12-09). 임상시험
-- 계획서처럼 회사명이 찍힌 문서가 대부분이라, 열리는 순간 비공개 매칭이
-- 무너진다. 여는 사람은 54단계의 「매칭 확정 후 공개」 칸과 같다.
--   · 의뢰를 올린 회사 · 운영자 · 최종 매칭된 파트너사
--
-- 파일은 비공개 버킷에 두고 읽기 정책을 두지 않는다. 열람은 서버가 자격을
-- 따진 뒤 짧은 서명 링크로만 내준다(회사소개서·사업자등록증과 같은 방식).

-- ── 1. 54단계 표 + 첨부 칸 ──────────────────────────────────
create table if not exists public.request_private (
  request_id uuid primary key references public.requests on delete cascade,
  data       jsonb  not null default '{}'::jsonb,
  lines      text[] not null default '{}',
  updated_at timestamptz not null default now()
);
alter table public.request_private add column if not exists attachment_path text;
alter table public.request_private add column if not exists attachment_name text;
alter table public.request_private enable row level security;
revoke all on public.request_private from anon, authenticated;

-- ── 2. 버킷 ─────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('request-attachments', 'request-attachments', false, 10485760, array[
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/jpeg', 'image/png',
  'application/x-hwp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 자기 회사 폴더에만 올리고 지운다. 읽기 정책은 두지 않는다.
drop policy if exists request_attachment_write_own on storage.objects;
create policy request_attachment_write_own on storage.objects
  for insert to authenticated
  with check (bucket_id = 'request-attachments'
              and (storage.foldername(name))[1] = current_company_id()::text);

drop policy if exists request_attachment_delete_own on storage.objects;
create policy request_attachment_delete_own on storage.objects
  for delete to authenticated
  using (bucket_id = 'request-attachments'
         and (storage.foldername(name))[1] = current_company_id()::text);

-- ── 3. 볼 수 있는 사람 ──────────────────────────────────────
create or replace function public.can_view_request_private(p_request_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from requests r
    where r.id = p_request_id
      and (
        r.company_id = current_company_id()
        or is_platform_admin()
        or (r.status in ('matched', 'completed') and exists (
              select 1 from quotes q
              where q.request_id = r.id
                and q.status = 'accepted'
                and q.company_id = current_company_id()))
      )
  );
$$;
revoke execute on function public.can_view_request_private(uuid) from public, anon;
grant execute on function public.can_view_request_private(uuid) to authenticated;

-- ── 4. 저장(54단계 함수를 첨부를 고려해 다시 정의) ──────────
create or replace function public.save_request_private(p_request_id uuid, p_data jsonb, p_lines text[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from requests r where r.id = p_request_id and r.company_id = current_company_id()) then
    raise exception '우리 회사 의뢰가 아닙니다.';
  end if;
  insert into request_private (request_id, data, lines, updated_at)
  values (p_request_id, coalesce(p_data, '{}'::jsonb), coalesce(p_lines, '{}'), now())
  on conflict (request_id) do update
    set data = excluded.data, lines = excluded.lines, updated_at = now();
end;
$$;
revoke execute on function public.save_request_private(uuid, jsonb, text[]) from public, anon;
grant execute on function public.save_request_private(uuid, jsonb, text[]) to authenticated;

-- 첨부 경로 기록. 파일은 화면이 먼저 올리고 여기서 연결한다. null이면 뗀다.
create or replace function public.set_request_attachment(p_request_id uuid, p_path text, p_name text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from requests r where r.id = p_request_id and r.company_id = current_company_id()) then
    raise exception '우리 회사 의뢰가 아닙니다.';
  end if;
  if p_path is not null and split_part(p_path, '/', 1) <> current_company_id()::text then
    raise exception '다른 회사의 경로입니다.';
  end if;
  insert into request_private (request_id, attachment_path, attachment_name, updated_at)
  values (p_request_id, p_path, case when p_path is null then null else p_name end, now())
  on conflict (request_id) do update
    set attachment_path = excluded.attachment_path,
        attachment_name = excluded.attachment_name,
        updated_at = now();
end;
$$;
revoke execute on function public.set_request_attachment(uuid, text, text) from public, anon;
grant execute on function public.set_request_attachment(uuid, text, text) to authenticated;

-- ── 5. 읽기(반환 칸이 늘어 다시 만든다) ─────────────────────
-- 의뢰사·운영자는 data까지, 매칭된 파트너사는 lines와 파일 이름만. 경로는
-- 누구에게도 주지 않는다 — 열람은 서버가 서명 링크로만 내준다.
drop function if exists public.get_request_private(uuid);
create function public.get_request_private(p_request_id uuid)
returns table (data jsonb, lines text[], attachment_name text)
language plpgsql stable security definer set search_path = public as $$
declare
  v_owner boolean;
begin
  if not can_view_request_private(p_request_id) then
    return;
  end if;
  select (r.company_id = current_company_id() or is_platform_admin()) into v_owner
  from requests r where r.id = p_request_id;
  return query
    select case when v_owner then rp.data else null end, rp.lines, rp.attachment_name
    from request_private rp where rp.request_id = p_request_id;
end;
$$;
revoke execute on function public.get_request_private(uuid) from public, anon;
grant execute on function public.get_request_private(uuid) to authenticated;

-- ── 확인 ────────────────────────────────────────────────────
-- 적용한 뒤 실제로 불러 봐야 한다(43단계).
--   파트너사로 select can_view_request_private('<매칭 전 의뢰 id>');  → false
