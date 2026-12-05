create table if not exists public.fsaos_assertion_jti (
  jti     uuid primary key,
  op_id   uuid,
  seen_at timestamptz not null default now()
);

create index if not exists fsaos_assertion_jti_seen_at_idx
  on public.fsaos_assertion_jti (seen_at);

alter table public.fsaos_assertion_jti enable row level security;
revoke all on public.fsaos_assertion_jti from anon, authenticated;

create or replace function public.prune_fsaos_assertion_jti()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.fsaos_assertion_jti
  where seen_at < now() - interval '1 hour';
$$;

revoke all on function public.prune_fsaos_assertion_jti() from public, anon, authenticated;