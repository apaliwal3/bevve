begin;

create index if not exists language_suggestions_pending_venue
  on public.language_suggestions(bar_id,language_code) where status = 'pending';

-- Share only distinct pending language codes. Suggestion history, contributor
-- identities and review metadata retain their existing owner/moderator policies.
create or replace function public.get_venue_catalog(p_offset integer default 0)
returns table(venue jsonb) language plpgsql stable security definer set search_path = '' as $$
begin
  if p_offset < 0 or p_offset is null then
    raise exception 'Invalid catalog offset' using errcode = '22023';
  end if;
  return query
  select to_jsonb(b) || jsonb_build_object(
    'crowd', (select to_jsonb(c) from public.get_bar_crowd(b.id) c),
    'bathrooms', (select to_jsonb(r) from public.get_bathroom_summary(b.id) r),
    'opinions', (select to_jsonb(o) from public.get_venue_opinions(b.id) o),
    'languages', coalesce((select jsonb_agg(jsonb_build_object('code',l.language_code) order by l.language_code)
      from public.bar_languages l where l.bar_id = b.id),'[]'::jsonb),
    'pending_languages', coalesce((select jsonb_agg(jsonb_build_object('code',p.language_code) order by p.language_code)
      from (select distinct s.language_code from public.language_suggestions s
        where s.bar_id = b.id and s.status = 'pending'
          and not exists (select 1 from public.bar_languages l where l.bar_id = s.bar_id and l.language_code = s.language_code)
      ) p),'[]'::jsonb),
    'drinks', coalesce((select jsonb_agg(to_jsonb(q) order by q.name,q.id) from (
      select distinct on(d.name,d.id) d.id,d.name,d.category,d.serving_ml,p.price_cents,p.currency,p.observed_at
      from public.drink_prices p join public.drinks d on d.id = p.drink_id
      where p.bar_id = b.id and p.currency = 'EUR'
      order by d.name,d.id,p.observed_at desc,p.id desc
    ) q),'[]'::jsonb)
  )
  from (select * from public.bars order by name,id offset p_offset limit 50) b
  order by b.name,b.id;
end;
$$;
revoke all on function public.get_venue_catalog(integer) from public,anon;
grant execute on function public.get_venue_catalog(integer) to authenticated;
notify pgrst, 'reload schema';
commit;
