-- Create table for Web Push subscriptions
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- Helpful index for lookups by user
create index if not exists idx_push_subscriptions_user on public.push_subscriptions (user_id);
