-- 59단계: 메인 화면 핫딜 전광판
--
-- ▶ 통째로 실행. 여러 번 돌려도 안전하다.
--
-- 메인 화면에서 승인된 핫딜을 돌려 보여 준다. 비회원도 보는 자리라
-- 가격은 내주지 않는다 — 경쟁 파트너사에 할인가가 보이면 안 된다(58단계).
-- 참고 사항(note)과 회사도 뺀다. 가격은 의뢰사에게만 list_webinar_deals가 준다.

create or replace function public.public_webinar_deals()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x.event_date, x.start_time), '[]'::jsonb)
  from (
    select d.id, d.title, d.event_date, d.start_time, d.end_time, d.includes, d.apply_by
    from webinar_deals d
    where d.status = 'open' and d.apply_by >= kst_today()
    order by d.event_date, d.start_time
    limit 8
  ) x;
$$;

revoke execute on function public.public_webinar_deals() from public;
grant execute on function public.public_webinar_deals() to anon, authenticated;

-- ── 확인 ────────────────────────────────────────────────────
-- select public.public_webinar_deals();   -- 올라온 핫딜이 없으면 []
