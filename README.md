# EduFlow · NWSSU CCIS Faculty Portal

An academic management portal for the **College of Computing and Information Sciences (CCIS)** at NWSSU. Faculty view their teaching load and submit grades; the department secretary manages faculty accounts, teaching loads, students and notices.

> Built from the *EduFlow Faculty Portal* design board.

## Features

**Faculty**
- Dashboard with assigned subjects, sections, student counts and pending grade submissions
- Weekly teaching schedule (Mon–Fri) with class details
- Assigned classes and handled sections
- Gradebook: save drafts, validate grades (1.00–5.00 in 0.25 steps), submit to the Registrar (submitted rows are locked)
- Academic deadlines calendar
- Request-status center (absence notices, schedule and room requests)
- In-app notifications, profile photo upload, change password

**Secretary / Dean**
- Department overview: faculty counts, grade-submission progress, absence alerts
- **Create faculty accounts** with a password the secretary sets (there is no public sign-up)
- **Teaching loads:** create the term, assign subjects and sections with any class length (1 to 4+ hours), schedule-conflict check
- **Student lists:** import from Excel / CSV (template included) or paste a list
- Grade monitoring, absence and notice inbox (acknowledge, notify section), role and access management

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | React 18, Vite, TypeScript, React Router |
| Styling & icons | Tailwind CSS v4, Lucide React |
| Backend | Supabase (PostgreSQL, Auth, Storage, Row Level Security) |
| Import | SheetJS (`xlsx`) |

## Getting started

### 1. Install and configure

```bash
git clone https://github.com/kyletechph/ERP-CCIS-Faculty.git
cd ERP-CCIS-Faculty
npm install
cp .env.example .env
```

Edit `.env` with your Supabase project values (Project Settings → API):

```
VITE_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR-ANON-PUBLIC-KEY
```

### 2. Set up Supabase

1. In **Authentication → Providers → Email**, turn **off** "Allow new users to sign up".
2. Open the **SQL Editor** and run these files from `supabase/`, one at a time, in this order:

   | # | File | Purpose |
   | - | --- | --- |
   | 1 | `setup/01_schema.sql` | Tables and types |
   | 2 | `security/01_helpers_and_guard.sql` | `is_secretary()` and profile guard |
   | 3 | `security/02_rls_policies.sql` | Row Level Security |
   | 4 | `security/03_storage_avatars.sql` | Profile photo bucket |
   | 5 | `public/01_resolve_login_email.sql` | Sign in with Employee ID |
   | 6 | `faculty/01_grade_submission.sql` | Grade submission functions |
   | 7 | `secretary/02_create_faculty_account.sql` | Secretary creates faculty logins |
   | 8 | `secretary/03_load_management.sql` | Auto-create gradebook rows |
   | 9 | `secretary/01_set_secretary_role.sql` | First secretary (see below) |

   Every file is safe to run again. `setup/00_reset.sql` wipes everything if you need a clean start, and `setup/02_clear_all_data.sql` empties the data but keeps the secretary.

3. **Create the first secretary:** go to *Authentication → Users → Add user* (tick *Auto Confirm User*), put that email into `secretary/01_set_secretary_role.sql`, and run it.

### 3. Run

```bash
npm run dev
```

Open http://localhost:5173 and sign in as the secretary.

## How it works

1. The secretary signs in and goes to **Teaching loads** to create the current term.
2. **Faculty directory → Add faculty account** creates a login (name, email, employee ID, employment type, password).
3. **Teaching loads → Assign a class**, then **Students** to import the class list.
4. The faculty member signs in and sees the schedule, classes and gradebook.

## Project structure

```
src/
  auth/          Login, change password, route protection, auth context
  faculty/       Dashboard, My Schedule, Assigned Classes, Gradebook, Calendar, Requests
  secretary/     Overview, Faculty directory, Teaching loads, Grade monitoring, Notices, Roles
  public/        Forgot password, 404
  shared/        Layout (AppShell), UI components, Supabase client, hooks, helpers, types
  App.tsx  main.tsx  styles.css
supabase/
  setup/  security/  public/  faculty/  secretary/   SQL files (run order above)
  functions/create-faculty/                          Optional Edge Function (not required)
TEST_CASES.csv   Manual test checklist
```

## Security

- Row Level Security on every table: faculty only see their own load, students, grades and requests.
- Submitted grades are locked at the database level; faculty can only edit `draft` rows.
- Faculty cannot change their own role, employment type, email or active status.
- Only an active secretary can create accounts (`create_faculty_account` checks the caller).
- Never commit `.env`. Only the public **anon** key belongs in the frontend; keep the service-role key out of this repo.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Preview the production build |

## Testing

A manual checklist of 26 scenarios is in [`TEST_CASES.csv`](TEST_CASES.csv).

## License

Add a license here (for example MIT) or keep the repository private to CCIS.
