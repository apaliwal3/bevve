begin;

alter table public.language_suggestions
 drop constraint language_suggestions_language_code_check;
alter table public.language_suggestions
 add constraint language_suggestions_language_code_check
 check(language_code in ('en','it','es','fr','de','pt','ar','ja','tr'));

create or replace function public.submit_language_suggestion(p_request_id uuid,p_bar_id uuid,p_language_code text)
returns public.language_suggestions language plpgsql security definer set search_path = '' as $$
declare saved public.language_suggestions; owner_id uuid := auth.uid();
begin
 if owner_id is null then raise exception 'Sign in first' using errcode = '42501'; end if;
 if p_request_id is null or p_bar_id is null or p_language_code is null or
    p_language_code not in ('en','it','es','fr','de','pt','ar','ja','tr') then raise exception 'Invalid language suggestion'; end if;
 -- Serialize a request ID across accounts and payloads before checking replay.
 perform pg_advisory_xact_lock(hashtextextended(p_request_id::text,0));
 select s.* into saved from public.language_suggestions s
 join private.language_suggestion_requests r on r.suggestion_id = s.id where r.request_id = p_request_id;
 if found then
   if saved.user_id <> owner_id or saved.bar_id <> p_bar_id or saved.language_code <> p_language_code then
     raise exception 'Request ID already used' using errcode = '22023';
   end if;
   return saved;
 end if;
 -- Different devices may submit the same pending suggestion concurrently.
 insert into public.language_suggestions(id,user_id,bar_id,language_code)
 values(p_request_id,owner_id,p_bar_id,p_language_code)
 on conflict (user_id,bar_id,language_code) where status = 'pending' do nothing returning * into saved;
 if not found then
   select * into saved from public.language_suggestions
    where user_id = owner_id and bar_id = p_bar_id and language_code = p_language_code and status = 'pending';
 end if;
 if saved.id is null then raise exception 'Suggestion changed; refresh and retry'; end if;
 insert into private.language_suggestion_requests(request_id,suggestion_id) values(p_request_id,saved.id);
 return saved;
end;
$$;

commit;
