-- Record-only: enable security_invoker on view (already applied live)
alter view public.dataset_categories_with_counts set (security_invoker = true);
