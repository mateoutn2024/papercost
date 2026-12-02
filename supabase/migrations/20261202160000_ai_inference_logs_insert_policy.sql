-- Allow authenticated business members to insert their own AI telemetry logs via RLS
grant insert on table public.ai_inference_logs to authenticated;

drop policy if exists "Members can insert own business ai logs"
on public.ai_inference_logs;

create policy "Members can insert own business ai logs"
on public.ai_inference_logs for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and public.is_business_member(business_id)
);
