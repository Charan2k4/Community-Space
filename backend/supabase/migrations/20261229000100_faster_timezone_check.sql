-- Faster time zone check when a space is saved.
--
-- pg_timezone_names reads every time zone file on the server each time it is
-- queried. On the hosted project one look-up took 35 to 280 ms, on every new space.
-- Ordinary names (Region/City, without digits or signs) are now checked by
-- converting a time, which reads one file. Any other name still uses the full list,
-- because the conversion would also accept invented offsets such as "Foo/Bar+3".
--
-- Only functions change: no table, row, policy or grant is touched.

create or replace function private.is_known_timezone(p_name text)
returns boolean
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_name is null then
    return false;
  end if;
  if p_name ~ '^[A-Z][A-Za-z]+(/[A-Z][A-Za-z_-]*[A-Za-z])+$' then
    perform now() at time zone p_name;
    return true;
  end if;
  return exists (select 1 from pg_catalog.pg_timezone_names where name = p_name);
exception
  when invalid_parameter_value then
    return false;
end;
$$;

revoke all on function private.is_known_timezone(text) from public, anon, authenticated;

-- The same rules as before; only the time zone check is replaced.
create or replace function private.guard_space_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  new.space_name := trim(new.space_name);
  new.city := trim(new.city);
  new.neighbourhood := trim(new.neighbourhood);
  new.state := trim(new.state);
  new.suitable_purposes := coalesce(array(select distinct unnest(new.suitable_purposes)), '{}');
  new.facilities := coalesce(array(select distinct unnest(new.facilities)), '{}');
  -- Trim, drop blanks and duplicates, keep the owner's order.
  new.resources := coalesce(array(
    select t.r
      from (
        select trim(x) as r, min(ord) as o
          from unnest(new.resources) with ordinality as u(x, ord)
         where trim(x) <> ''
         group by trim(x)
      ) t
     order by t.o
  ), '{}');
  if exists (select 1 from unnest(new.resources) r where char_length(r) > 80) then
    raise exception 'Each resource name must be 80 characters or fewer.' using errcode = 'P0001';
  end if;
  if new.pricing_type = 'free' then
    new.price_amount := null;
    new.pricing_unit := null;
  end if;

  if tg_op = 'INSERT' or new.timezone is distinct from old.timezone then
    if not private.is_known_timezone(new.timezone) then
      raise exception 'Unknown time zone "%".', new.timezone using errcode = 'P0001';
    end if;
  end if;

  if tg_op = 'UPDATE' and v_uid is not null and not private.is_admin() then
    if new.owner_id is distinct from old.owner_id then
      raise exception 'The owner of a listing cannot be changed.' using errcode = '42501';
    end if;

    if new.organization_id is distinct from old.organization_id then
      -- Attaching to an organization requires manager rights in it.
      if new.organization_id is not null and not private.is_org_manager(new.organization_id) then
        raise exception 'You can only link a listing to an organization you manage.' using errcode = '42501';
      end if;
      -- Detaching from an organization: listing owner or organization admin only.
      if old.organization_id is not null
         and old.owner_id <> v_uid
         and not private.is_org_admin(old.organization_id) then
        raise exception 'Only the listing owner or an organization admin can remove it from the organization.'
          using errcode = '42501';
      end if;
    end if;
  end if;

  return new;
end;
$$;
