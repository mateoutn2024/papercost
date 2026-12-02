-- =====================================================
-- PAPERCOST - AI INFERENCE TELEMETRY & QUOTA LOGS
-- =====================================================

create table if not exists public.ai_inference_logs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null default 'ai-cost-advisor',
  model text not null,
  action text not null,
  http_status integer not null,
  latency_ms integer not null check (latency_ms >= 0),
  prompt_tokens integer not null default 0 check (prompt_tokens >= 0),
  completion_tokens integer not null default 0 check (completion_tokens >= 0),
  total_tokens integer not null default 0 check (total_tokens >= 0),
  estimated_cost_usd numeric(10,6) not null default 0 check (estimated_cost_usd >= 0),
  prompt_injection_blocked boolean not null default false,
  request_payload jsonb,
  response_summary text,
  created_at timestamptz not null default now()
);

alter table public.ai_inference_logs enable row level security;

grant select on table public.ai_inference_logs to authenticated;

create policy "Members can view business ai logs"
on public.ai_inference_logs for select
to authenticated
using (public.is_business_member(business_id));

create index if not exists idx_ai_inference_logs_business_created
  on public.ai_inference_logs(business_id, created_at desc);

create index if not exists idx_ai_inference_logs_user_created
  on public.ai_inference_logs(user_id, created_at desc);
