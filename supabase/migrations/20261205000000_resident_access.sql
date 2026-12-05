create table if not exists public.resident_memberships (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  role text not null check (role in ('resident', 'admin')),
  status text not null check (status in ('pending', 'active', 'suspended', 'revoked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists resident_memberships_email_idx
  on public.resident_memberships (lower(email));

create table if not exists public.resident_invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  status text not null check (status in ('pending', 'accepted', 'revoked', 'expired')),
  invited_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz
);

create unique index if not exists resident_invitations_one_pending_email
  on public.resident_invitations (lower(email))
  where status = 'pending';

create table if not exists public.resident_documents (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  description text,
  object_path text not null unique check (length(trim(object_path)) > 0),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

alter table public.resident_memberships enable row level security;
alter table public.resident_invitations enable row level security;
alter table public.resident_documents enable row level security;

revoke all on public.resident_memberships, public.resident_invitations, public.resident_documents
  from anon, authenticated;
grant select on public.resident_memberships, public.resident_documents to authenticated;
grant all on public.resident_memberships, public.resident_invitations, public.resident_documents
  to service_role;

drop policy if exists "Residents read own membership" on public.resident_memberships;
create policy "Residents read own membership"
  on public.resident_memberships for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Active residents read document metadata" on public.resident_documents;
create policy "Active residents read document metadata"
  on public.resident_documents for select to authenticated
  using (
    exists (
      select 1 from public.resident_memberships m
      where m.user_id = auth.uid() and m.status = 'active'
    )
  );

insert into storage.buckets (id, name, public, file_size_limit)
values ('resident-documents', 'resident-documents', false, 52428800)
on conflict (id) do update set public = false;

drop policy if exists "Active residents read private documents" on storage.objects;
create policy "Active residents read private documents"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'resident-documents'
    and exists (
      select 1 from public.resident_memberships m
      where m.user_id = auth.uid() and m.status = 'active'
    )
  );

create or replace function public.create_resident_invitation(
  p_email text,
  p_invited_by uuid
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  invitation_id uuid;
  normalized_email text := lower(trim(p_email));
begin
  if normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'invalid_email';
  end if;

  update public.resident_invitations
  set status = 'expired'
  where lower(email) = normalized_email
    and status = 'pending'
    and expires_at <= now();

  if exists (
    select 1 from public.resident_memberships
    where lower(email) = normalized_email and status = 'active'
  ) then
    raise exception 'resident_already_active';
  end if;

  insert into public.resident_invitations (email, status, invited_by, expires_at)
  values (normalized_email, 'pending', p_invited_by, now() + interval '7 days')
  returning id into invitation_id;

  return invitation_id;
end;
$$;

create or replace function public.accept_resident_invitation(
  p_user_id uuid,
  p_email text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  invitation_id uuid;
  normalized_email text := lower(trim(p_email));
begin
  if not exists (
    select 1 from auth.users
    where id = p_user_id and lower(email) = normalized_email
  ) then
    raise exception 'authenticated_email_mismatch';
  end if;

  select id into invitation_id
  from public.resident_invitations
  where lower(email) = normalized_email
    and status = 'pending'
    and expires_at > now()
  for update;

  if invitation_id is null then
    update public.resident_invitations
    set status = 'expired'
    where lower(email) = normalized_email
      and status = 'pending'
      and expires_at <= now();
    raise exception 'invitation_invalid_or_expired';
  end if;

  update public.resident_invitations
  set status = 'accepted', accepted_at = now()
  where id = invitation_id;

  insert into public.resident_memberships (user_id, email, role, status)
  values (p_user_id, normalized_email, 'resident', 'active')
  on conflict (user_id) do update
    set email = excluded.email,
        role = 'resident',
        status = 'active',
        updated_at = now();
end;
$$;

create or replace function public.bootstrap_first_resident_admin(
  p_user_id uuid,
  p_email text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  normalized_email text := lower(trim(p_email));
begin
  perform pg_advisory_xact_lock(hashtext('bootstrap_first_resident_admin'));

  if not exists (
    select 1 from auth.users
    where id = p_user_id and lower(email) = normalized_email
  ) then
    raise exception 'authenticated_email_mismatch';
  end if;

  if exists (
    select 1 from public.resident_memberships where role = 'admin'
  ) then
    raise exception 'admin_already_bootstrapped';
  end if;

  insert into public.resident_memberships (user_id, email, role, status)
  values (p_user_id, normalized_email, 'admin', 'active')
  on conflict (user_id) do update
    set email = excluded.email,
        role = 'admin',
        status = 'active',
        updated_at = now();
end;
$$;

create or replace function public.revoke_resident_access(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_role text;
  target_status text;
begin
  perform pg_advisory_xact_lock(hashtext('revoke_resident_access'));

  select role, status into target_role, target_status
  from public.resident_memberships
  where user_id = p_user_id
  for update;

  if target_role is null then
    raise exception 'membership_not_found';
  end if;

  if target_role = 'admin' and target_status = 'active'
    and (select count(*) from public.resident_memberships
         where role = 'admin' and status = 'active') <= 1 then
    raise exception 'cannot_revoke_last_active_admin';
  end if;

  update public.resident_memberships
  set status = 'revoked', updated_at = now()
  where user_id = p_user_id;
end;
$$;

create or replace function public.revoke_resident_invitation(p_invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.resident_invitations
  set status = 'revoked'
  where id = p_invitation_id and status = 'pending';

  if not found then
    raise exception 'pending_invitation_not_found';
  end if;
end;
$$;

revoke all on function public.create_resident_invitation(text, uuid) from public, anon, authenticated;
revoke all on function public.accept_resident_invitation(uuid, text) from public, anon, authenticated;
revoke all on function public.bootstrap_first_resident_admin(uuid, text) from public, anon, authenticated;
revoke all on function public.revoke_resident_access(uuid) from public, anon, authenticated;
revoke all on function public.revoke_resident_invitation(uuid) from public, anon, authenticated;
grant execute on function public.create_resident_invitation(text, uuid) to service_role;
grant execute on function public.accept_resident_invitation(uuid, text) to service_role;
grant execute on function public.bootstrap_first_resident_admin(uuid, text) to service_role;
grant execute on function public.revoke_resident_access(uuid) to service_role;
grant execute on function public.revoke_resident_invitation(uuid) to service_role;
