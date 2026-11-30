Run each file separately in Supabase > SQL Editor (paste, Run). Every file is safe to run again.

 1. setup/01_schema.sql                  tables and types
 2. security/01_helpers_and_guard.sql    is_secretary() + profile guard
 3. security/02_rls_policies.sql         row level security
 4. security/03_storage_avatars.sql      photo bucket + rules
 5. public/01_resolve_login_email.sql    login with Employee ID
 6. faculty/01_grade_submission.sql      grade submit functions
 7. secretary/01_set_secretary_role.sql  first secretary (create the user in Authentication > Users first)

No demo data is included: faculty, classes and students start empty. The secretary adds faculty in the portal.

setup/02_clear_all_data.sql  empties all data and faculty accounts (keeps the secretary).
setup/00_reset.sql           drops everything the portal created, for a fully clean start.
