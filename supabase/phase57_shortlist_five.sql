-- 57단계: 1차 선정 최대 3곳 → 5곳
--
-- ▶ 통째로 실행. 여러 번 돌려도 안전하다.
--
-- 사용자 결정(2026-12-15): 의뢰사가 견적 중 최대 5곳까지 1차 선정해 보완
-- 견적을 받을 수 있게 한다. 17단계 함수에서 숫자와 안내 문구만 바꿨다.
-- 운영정책 제5조, FAQ, 챗봇 안내도 같은 날 5곳으로 고쳤다.

create or replace function public.shortlist_quote(p_quote_id uuid, p_on boolean)
returns quotes
language plpgsql security definer set search_path = public as $$
declare
  v_company_id uuid := current_company_id();
  v_quote      quotes;
  v_request    requests;
  v_count      int;
  v_member     uuid;
begin
  select q.* into v_quote
  from quotes q join requests r on r.id = q.request_id
  where q.id = p_quote_id and r.company_id = v_company_id;

  if v_quote.id is null then
    raise exception '내 의뢰에 달린 견적이 아닙니다.';
  end if;

  select * into v_request from requests where id = v_quote.request_id;
  if v_request.status <> 'pending' then
    raise exception '이미 마감된 의뢰입니다.';
  end if;

  if p_on then
    if v_quote.shortlisted_at is not null then
      return v_quote;   -- 이미 선정됨. 조용히 넘어간다.
    end if;

    select count(*) into v_count
    from quotes where request_id = v_quote.request_id and shortlisted_at is not null;
    if v_count >= 5 then
      raise exception '1차 선정은 최대 5곳까지 가능합니다. 다른 곳을 해제한 뒤 선택해주세요.';
    end if;

    update quotes set shortlisted_at = now()
    where id = p_quote_id returning * into v_quote;

    -- 선정된 파트너사에 알린다. 의뢰사가 누구인지는 아직 밝히지 않는다.
    for v_member in
      select p.id from profiles p
      where p.company_id = v_quote.company_id and p.status = 'approved'
    loop
      insert into notifications (profile_id, message, link)
      values (
        v_member,
        format('[1차 선정] "%s" 의뢰의 1차 선정 대상이 되었습니다. 조건을 보완해 다시 제출하실 수 있습니다. 최종 선정 시 의뢰사 연락처가 공개됩니다.',
               v_request.title),
        '/dashboard/partner'
      );
    end loop;
  else
    update quotes set shortlisted_at = null
    where id = p_quote_id returning * into v_quote;
  end if;

  return v_quote;
end;
$$;

grant execute on function public.shortlist_quote to authenticated;

-- ── 확인 ─────────────────────────────────────────────────────
-- select prosrc like '%v_count >= 5%' as ok from pg_proc where proname = 'shortlist_quote';
