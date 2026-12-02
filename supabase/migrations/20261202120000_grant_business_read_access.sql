-- Allow authenticated users to read only rows permitted by RLS.
GRANT SELECT ON TABLE public.businesses TO authenticated;
GRANT SELECT ON TABLE public.business_members TO authenticated;
