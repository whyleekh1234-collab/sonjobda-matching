-- 58단계: 웨비나 핫딜
--
-- ▶ 통째로 실행. 여러 번 돌려도 안전하다.
--
-- 웨비나 회사의 일정이 비면 그 날짜를 할인가로 의뢰사에 먼저 제안한다.
-- 지금 매칭(의뢰사가 올리고 파트너사가 견적)과 방향이 반대다.
--
-- 정한 것(2026-12-17)
--   누가 올리나  「마케팅 대행」 분야로 등록한 승인된 파트너사
--   누가 보나    승인된 의뢰사. 그 회사가 「마케팅 대행」 파트너사이기도 하면
--                못 본다 — 경쟁사의 할인가가 보이면 안 된다(11단계와 같은 기준).
--   언제 공개    운영자가 승인한 뒤. 고치면 다시 승인받는다.
--   회사명       양쪽 모두 매칭 전까지 비공개. 파트너사가 신청을 수락하면
--                그 두 회사에만 회사명과 연락처가 열린다.
--
-- 표는 아무에게도 직접 열지 않는다. 회사명을 가리는 일을 화면에 맡기면
-- API로 바로 읽힌다. 전부 함수로만 드나든다.

create table if not exists public.webinar_deals (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references companies on delete cascade,
  created_by    uuid references profiles on delete set null,
  title         text not null,
  event_date    date not null,
  start_time    time not null,
  end_time      time not null,
  list_price    bigint not null,
  deal_price    bigint not null,
  includes      text not null,
  note          text,
  apply_by      date not null,
  status        text not null default 'review',
  reject_reason text,
  created_at    timestamptz not null default now(),
  matched_at    timestamptz,
  constraint webinar_deals_status check (status in ('review', 'open', 'rejected', 'matched', 'closed')),
  constraint webinar_deals_price  check (deal_price > 0 and deal_price < list_price),
  constraint webinar_deals_time   check (end_time > start_time),
  constraint webinar_deals_dates  check (apply_by <= event_date)
);

create table if not exists public.webinar_deal_applications (
  id         uuid primary key default gen_random_uuid(),
  deal_id    uuid not null references webinar_deals on delete cascade,
  company_id uuid not null references companies on delete cascade,
  applied_by uuid references profiles on delete set null,
  message    text not null,
  status     text not null default 'applied',
  created_at timestamptz not null default now(),
  constraint webinar_app_status check (status in ('applied', 'accepted', 'declined', 'withdrawn')),
  unique (deal_id, company_id)
);

create index if not exists webinar_deals_company_idx on public.webinar_deals (company_id);
create index if not exists webinar_deals_status_idx  on public.webinar_deals (status, event_date);
-- 한 핫딜에 수락은 하나뿐이다. 동시에 눌러도 DB가 막는다.
create unique index if not exists webinar_app_one_accepted
  on public.webinar_deal_applications (deal_id) where status = 'accepted';

alter table public.webinar_deals             enable row level security;
alter table public.webinar_deal_applications enable row level security;
revoke all on public.webinar_deals             from public, anon, authenticated;
revoke all on public.webinar_deal_applications from public, anon, authenticated;

-- 서버 시계는 UTC다. 오늘을 한국 날짜로 센다.
create or replace function public.kst_today()
returns date language sql stable set search_path = public as $$
  select (now() at time zone 'Asia/Seoul')::date;
$$;

-- ── 자격 ────────────────────────────────────────────────────
create or replace function public.can_post_hotdeal()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select p.status = 'approved' and 'partner' = any (p.roles)
       and '마케팅 대행' = any (p.partner_categories)
    from profiles p where p.id = auth.uid()), false);
$$;

create or replace function public.can_browse_hotdeal()
returns boolean language sql stable security definer set search_path = public as $$
  select is_approved() and i_am_client()
     and not ('마케팅 대행' = any (company_partner_categories(current_company_id())));
$$;

-- 알림. 회사의 승인된 회원 모두에게.
create or replace function public.hotdeal_notify(p_company uuid, p_message text)
returns void language sql security definer set search_path = public as $$
  insert into notifications (profile_id, message, link)
  select p.id, p_message, '/hotdeals'
  from profiles p where p.company_id = p_company and p.status = 'approved';
$$;

-- ── 파트너사 ────────────────────────────────────────────────
create or replace function public.save_webinar_deal(
  p_id uuid, p_title text, p_event_date date, p_start time, p_end time,
  p_list_price bigint, p_deal_price bigint, p_includes text, p_note text, p_apply_by date
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_deal webinar_deals;
  v_id   uuid;
begin
  if not can_post_hotdeal() then
    raise exception '「마케팅 대행」 분야로 등록한 파트너사만 핫딜을 올릴 수 있습니다.';
  end if;
  if coalesce(trim(p_title), '') = '' or coalesce(trim(p_includes), '') = '' then
    raise exception '제목과 포함 내용을 입력해주세요.';
  end if;
  if length(p_title) > 80 or length(p_includes) > 1000 or length(coalesce(p_note, '')) > 1000 then
    raise exception '입력한 글이 너무 깁니다.';
  end if;
  if p_event_date is null or p_apply_by is null or p_start is null or p_end is null then
    raise exception '날짜와 시간을 입력해주세요.';
  end if;
  if p_event_date <= kst_today() then
    raise exception '웨비나 날짜는 내일부터 고를 수 있습니다.';
  end if;
  if p_apply_by < kst_today() or p_apply_by > p_event_date then
    raise exception '신청 마감일은 오늘부터 웨비나 날짜 사이여야 합니다.';
  end if;
  if p_end <= p_start then
    raise exception '끝나는 시간이 시작 시간보다 늦어야 합니다.';
  end if;
  if p_list_price is null or p_deal_price is null or p_deal_price <= 0 or p_deal_price >= p_list_price then
    raise exception '핫딜가는 정상가보다 낮아야 합니다.';
  end if;

  if p_id is null then
    insert into webinar_deals (company_id, created_by, title, event_date, start_time, end_time,
                               list_price, deal_price, includes, note, apply_by)
    values (current_company_id(), auth.uid(), trim(p_title), p_event_date, p_start, p_end,
            p_list_price, p_deal_price, trim(p_includes), nullif(trim(coalesce(p_note, '')), ''), p_apply_by)
    returning id into v_id;
  else
    select * into v_deal from webinar_deals
     where id = p_id and company_id = current_company_id() for update;
    if v_deal.id is null then
      raise exception '우리 회사의 핫딜이 아닙니다.';
    end if;
    if v_deal.status not in ('review', 'open', 'rejected') then
      raise exception '이미 끝난 핫딜은 고칠 수 없습니다.';
    end if;
    -- 신청한 쪽은 그때 본 조건을 보고 신청했다. 뒤에서 바꾸지 못하게 한다.
    if exists (select 1 from webinar_deal_applications where deal_id = p_id and status = 'applied') then
      raise exception '신청이 들어온 핫딜은 고칠 수 없습니다. 내린 뒤 새로 올려주세요.';
    end if;
    update webinar_deals set
      title = trim(p_title), event_date = p_event_date, start_time = p_start, end_time = p_end,
      list_price = p_list_price, deal_price = p_deal_price, includes = trim(p_includes),
      note = nullif(trim(coalesce(p_note, '')), ''), apply_by = p_apply_by,
      status = 'review', reject_reason = null
    where id = p_id;
    v_id := p_id;
  end if;

  insert into notifications (profile_id, message, link)
  select p.id, format('[웨비나 핫딜] "%s" 승인 요청이 들어왔습니다.', trim(p_title)), '/admin'
  from profiles p where p.is_platform_admin;

  return v_id;
end;
$$;

create or replace function public.close_webinar_deal(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_deal webinar_deals;
  v_co   uuid;
begin
  select * into v_deal from webinar_deals
   where id = p_id and company_id = current_company_id() for update;
  if v_deal.id is null or not is_approved() then
    raise exception '우리 회사의 핫딜이 아닙니다.';
  end if;
  if v_deal.status in ('matched', 'closed') then
    raise exception '이미 끝난 핫딜입니다.';
  end if;
  update webinar_deals set status = 'closed' where id = p_id;
  for v_co in
    update webinar_deal_applications set status = 'declined'
     where deal_id = p_id and status = 'applied' returning company_id
  loop
    perform hotdeal_notify(v_co, format('[웨비나 핫딜] 신청하신 "%s"이(가) 파트너사 사정으로 내려갔습니다.', v_deal.title));
  end loop;
end;
$$;

-- 우리 회사 핫딜과 들어온 신청. 신청한 회사가 누구인지는 주지 않는다.
create or replace function public.my_webinar_deals()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(
    to_jsonb(d) - 'company_id' - 'created_by' || jsonb_build_object('applications', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id, 'message', a.message, 'status', a.status, 'created_at', a.created_at
      ) order by a.created_at), '[]'::jsonb)
      from webinar_deal_applications a where a.deal_id = d.id and a.status <> 'withdrawn'
    )) order by d.created_at desc), '[]'::jsonb)
  from webinar_deals d
  where d.company_id = current_company_id() and is_approved();
$$;

create or replace function public.accept_webinar_application(p_application_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_deal webinar_deals;
  v_app  webinar_deal_applications;
  v_co   uuid;
begin
  select d.* into v_deal from webinar_deals d
    join webinar_deal_applications a on a.deal_id = d.id
   where a.id = p_application_id and d.company_id = current_company_id()
     for update of d;
  if v_deal.id is null or not is_approved() then
    raise exception '우리 회사 핫딜에 들어온 신청이 아닙니다.';
  end if;
  if v_deal.status <> 'open' then
    raise exception '이미 끝난 핫딜입니다.';
  end if;
  if v_deal.event_date < kst_today() then
    raise exception '웨비나 날짜가 지났습니다.';
  end if;
  -- 핫딜을 잠근 뒤에 읽는다. 그 사이 신청을 취소했을 수 있다.
  select * into v_app from webinar_deal_applications where id = p_application_id for update;
  if v_app.status <> 'applied' then
    raise exception '취소되었거나 이미 처리된 신청입니다.';
  end if;

  update webinar_deal_applications set status = 'accepted' where id = v_app.id;
  update webinar_deals set status = 'matched', matched_at = now() where id = v_deal.id;
  perform hotdeal_notify(v_app.company_id,
    format('[웨비나 핫딜] "%s" 신청이 수락되어 매칭되었습니다. 파트너사 연락처가 공개되었습니다.', v_deal.title));

  for v_co in
    update webinar_deal_applications set status = 'declined'
     where deal_id = v_deal.id and status = 'applied' returning company_id
  loop
    perform hotdeal_notify(v_co, format('[웨비나 핫딜] 신청하신 "%s"은(는) 다른 회사와 매칭되었습니다.', v_deal.title));
  end loop;
end;
$$;

create or replace function public.decline_webinar_application(p_application_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_co    uuid;
  v_title text;
begin
  update webinar_deal_applications a set status = 'declined'
    from webinar_deals d
   where a.id = p_application_id and d.id = a.deal_id
     and d.company_id = current_company_id() and a.status = 'applied' and is_approved()
  returning a.company_id, d.title into v_co, v_title;
  if v_co is null then
    raise exception '취소되었거나 이미 처리된 신청입니다.';
  end if;
  perform hotdeal_notify(v_co, format('[웨비나 핫딜] 신청하신 "%s"이(가) 성사되지 않았습니다.', v_title));
end;
$$;

-- ── 의뢰사 ──────────────────────────────────────────────────
-- 열려 있는 핫딜과, 닫혔더라도 우리가 신청한 핫딜. 파트너사 이름은 없다.
create or replace function public.list_webinar_deals()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', d.id, 'title', d.title, 'event_date', d.event_date,
      'start_time', d.start_time, 'end_time', d.end_time,
      'list_price', d.list_price, 'deal_price', d.deal_price,
      'includes', d.includes, 'note', d.note, 'apply_by', d.apply_by,
      'can_apply', d.status = 'open' and d.apply_by >= kst_today(),
      'my_status', a.status
    ) order by d.event_date, d.start_time), '[]'::jsonb)
  from webinar_deals d
  left join webinar_deal_applications a
    on a.deal_id = d.id and a.company_id = current_company_id() and a.status <> 'withdrawn'
  where can_browse_hotdeal()
    and d.company_id <> current_company_id()
    and ((d.status = 'open' and d.apply_by >= kst_today()) or a.id is not null);
$$;

create or replace function public.apply_webinar_deal(p_deal_id uuid, p_message text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_deal webinar_deals;
  v_rows int;
begin
  if not can_browse_hotdeal() then
    raise exception '승인된 의뢰사만 신청할 수 있습니다.';
  end if;
  if coalesce(trim(p_message), '') = '' then
    raise exception '웨비나 주제와 필요한 내용을 적어주세요.';
  end if;
  if length(p_message) > 1000 then
    raise exception '입력한 글이 너무 깁니다.';
  end if;
  select * into v_deal from webinar_deals where id = p_deal_id for update;
  if v_deal.id is null or v_deal.status <> 'open' or v_deal.apply_by < kst_today() then
    raise exception '마감된 핫딜입니다.';
  end if;
  if v_deal.company_id = current_company_id() then
    raise exception '우리 회사가 올린 핫딜입니다.';
  end if;

  insert into webinar_deal_applications as a (deal_id, company_id, applied_by, message)
  values (p_deal_id, current_company_id(), auth.uid(), trim(p_message))
  on conflict (deal_id, company_id) do update
    set status = 'applied', message = excluded.message, applied_by = excluded.applied_by, created_at = now()
    where a.status = 'withdrawn';
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    raise exception '이미 신청한 핫딜입니다.';
  end if;
  perform hotdeal_notify(v_deal.company_id,
    format('[웨비나 핫딜] "%s"에 새 신청이 들어왔습니다. 수락하면 서로 연락처가 공개됩니다.', v_deal.title));
end;
$$;

create or replace function public.withdraw_webinar_application(p_deal_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update webinar_deal_applications set status = 'withdrawn'
   where deal_id = p_deal_id and company_id = current_company_id()
     and status = 'applied' and is_approved();
  if not found then
    raise exception '취소할 수 있는 신청이 없습니다.';
  end if;
end;
$$;

-- ── 매칭된 두 회사의 연락처 ─────────────────────────────────
create or replace function public.get_webinar_deal_contacts(p_deal_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, auth, pg_temp as $$
declare
  v_me   uuid := current_company_id();
  v_deal webinar_deals;
  v_app  webinar_deal_applications;
begin
  select * into v_deal from webinar_deals where id = p_deal_id;
  select * into v_app from webinar_deal_applications where deal_id = p_deal_id and status = 'accepted';
  if v_me is null or not is_approved() or v_app.id is null
     or v_me not in (v_deal.company_id, v_app.company_id) then
    raise exception '매칭이 성사된 당사자에게만 공개됩니다.';
  end if;
  return (
    select jsonb_build_object('company_name', c.name, 'contact_name', p.name,
                              'email', u.email, 'phone', p.phone)
    from profiles p
    join companies c on c.id = p.company_id
    join auth.users u on u.id = p.id
    where p.id = case when v_me = v_deal.company_id
                      then pick_contact_profile(v_app.applied_by, v_app.company_id)
                      else pick_contact_profile(v_deal.created_by, v_deal.company_id) end);
end;
$$;

-- ── 운영자 ──────────────────────────────────────────────────
create or replace function public.admin_list_webinar_deals()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform admin_guard();
  return (
    select coalesce(jsonb_agg(
      to_jsonb(d) || jsonb_build_object(
        'company_name', c.name,
        'applied_count', (select count(*) from webinar_deal_applications a where a.deal_id = d.id and a.status <> 'withdrawn'),
        'matched_company', (select mc.name from webinar_deal_applications a join companies mc on mc.id = a.company_id
                             where a.deal_id = d.id and a.status = 'accepted')
      ) order by (d.status = 'review') desc, d.created_at desc), '[]'::jsonb)
    from webinar_deals d join companies c on c.id = d.company_id);
end;
$$;

create or replace function public.admin_review_webinar_deal(p_id uuid, p_approve boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_deal webinar_deals;
begin
  perform admin_guard();
  select * into v_deal from webinar_deals where id = p_id for update;
  if v_deal.id is null or v_deal.status <> 'review' then
    raise exception '승인 대기 중인 핫딜이 아닙니다.';
  end if;
  if p_approve then
    if v_deal.apply_by < kst_today() then
      raise exception '신청 마감일이 지난 핫딜입니다.';
    end if;
    update webinar_deals set status = 'open', reject_reason = null where id = p_id;
    perform hotdeal_notify(v_deal.company_id, format('[웨비나 핫딜] "%s"이(가) 승인되어 의뢰사에 공개되었습니다.', v_deal.title));
  else
    if coalesce(trim(p_reason), '') = '' then
      raise exception '반려 사유를 적어주세요.';
    end if;
    update webinar_deals set status = 'rejected', reject_reason = trim(p_reason) where id = p_id;
    perform hotdeal_notify(v_deal.company_id, format('[웨비나 핫딜] "%s"이(가) 반려되었습니다. 사유: %s', v_deal.title, trim(p_reason)));
  end if;
end;
$$;

-- ── 실행 권한. 기본으로 붙는 PUBLIC을 먼저 뗀다 ─────────────
revoke execute on function
  public.kst_today(), public.can_post_hotdeal(), public.can_browse_hotdeal(), public.hotdeal_notify(uuid, text),
  public.save_webinar_deal(uuid, text, date, time, time, bigint, bigint, text, text, date),
  public.close_webinar_deal(uuid), public.my_webinar_deals(),
  public.accept_webinar_application(uuid), public.decline_webinar_application(uuid),
  public.list_webinar_deals(), public.apply_webinar_deal(uuid, text), public.withdraw_webinar_application(uuid),
  public.get_webinar_deal_contacts(uuid),
  public.admin_list_webinar_deals(), public.admin_review_webinar_deal(uuid, boolean, text)
from public, anon, authenticated;

-- hotdeal_notify는 빠져 있다. 열어 두면 아무에게나 알림을 꽂을 수 있다.
grant execute on function
  public.can_post_hotdeal(), public.can_browse_hotdeal(),
  public.save_webinar_deal(uuid, text, date, time, time, bigint, bigint, text, text, date),
  public.close_webinar_deal(uuid), public.my_webinar_deals(),
  public.accept_webinar_application(uuid), public.decline_webinar_application(uuid),
  public.list_webinar_deals(), public.apply_webinar_deal(uuid, text), public.withdraw_webinar_application(uuid),
  public.get_webinar_deal_contacts(uuid),
  public.admin_list_webinar_deals(), public.admin_review_webinar_deal(uuid, boolean, text)
to authenticated;

-- ── 확인 ────────────────────────────────────────────────────
-- select count(*) from public.webinar_deals;   -- 0이면 정상
