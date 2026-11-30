Run in the Supabase SQL Editor, in this order:
1. setup/01_schema.sql
2. security/01_helpers_and_guard.sql, 02_rls_policies.sql, 03_storage_avatars.sql
3. public/01_resolve_login_email.sql
4. faculty/01_grade_submission.sql
5. secretary/01_set_secretary_role.sql  (after creating the secretary in Authentication > Users)
6. setup/99_demo_seed.sql (optional demo data)
Or run legacy/ccis_all_in_one.sql once instead of steps 1-4 and 6.
