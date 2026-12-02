-- PaperCost: create a business and its owner membership atomically.
-- SECURITY DEFINER is required for the atomic owner-membership insert. Inputs are constrained to auth.uid().

create or replace function public.create_business_for_current_user(
  p_name text,
  p_currency text default 'ARS'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  new_business_id uuid;
  normalized_name text := btrim(p_name);
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  if normalized_name is null or char_length(normalized_name) < 2
     or char_length(normalized_name) > 100 then
    raise exception 'Business name must contain between 2 and 100 characters';
  end if;

  if p_currency is null or p_currency !~ '^[A-Z]{3}$' then
    raise exception 'Currency must be a three-letter uppercase code';
  end if;

  insert into public.businesses (name, currency, created_by)
  values (normalized_name, p_currency, current_user_id)
  returning id into new_business_id;

  insert into public.business_members (business_id, user_id, role)
  values (new_business_id, current_user_id, 'owner');

  return new_business_id;
end;
$$;

revoke all on function public.create_business_for_current_user(text, text) from public;
grant execute on function public.create_business_for_current_user(text, text) to authenticated;
