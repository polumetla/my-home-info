# my-home-info
A local home information site.

## Resident access setup

Resident-only materials use Supabase Auth and Postgres. The existing `/residents` utilities and
provider directory, public home/property pages, and `/api/search-data` remain public; the
JSON-backed homes and utility data are not moved into the resident database. Public search returns
only homes, utilities, and schools—not private document metadata. There is no self-registration
page. `/resident-documents`, `/admin`, and resident document APIs require active membership checked
on the server for every request.

1. Create a Supabase project and configure email authentication. Disable public email signups in
   **Authentication → Settings → User Signups**. Configure working email delivery (SMTP for
   production) and set the project Site URL to the deployed site. Add the deployed
   `https://your-site.example/auth/confirm` URL to the allowed redirect URLs.
2. Apply `supabase/migrations/20261205000000_resident_access.sql` using the Supabase SQL editor or
   Supabase CLI. It creates the membership/invitation/document tables, server-only RPCs, RLS policies,
   and a private `resident-documents` Storage bucket. Never make that bucket public.
3. Configure these environment variables in the deployment and local `.env.local` (never commit
   `.env.local`):

   | Variable | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable/anon key |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key; server-only, never use a `NEXT_PUBLIC_` prefix |
   | `NEXT_PUBLIC_SITE_URL` | Canonical site origin, using HTTPS in production |
   | `RESIDENT_BOOTSTRAP_ADMIN_EMAIL` | Email for the one permitted first-admin bootstrap |
   | `RESIDENT_BOOTSTRAP_TOKEN` | One-time high-entropy secret, held only in server environment settings |

   `.env.example` lists the variable names without credentials. Never commit actual keys or tokens.
4. In the Supabase Dashboard, create the bootstrap account under **Authentication → Users** using
   the configured bootstrap email and mark it confirmed. This is an administrative account
   creation, not public signup. Visit `/login`, request a sign-in link for that email, then visit
   `/admin/bootstrap` and enter the bootstrap token. The database permits this only if no admin
   membership exists, and the authenticated email must match the configured bootstrap email. After
   success, remove `RESIDENT_BOOTSTRAP_TOKEN` from the deployment environment. The token is
   submitted once in an HTTPS authorization header and is not stored by the app.
5. In Supabase **Authentication → Email Templates**, ensure invite and magic-link emails link to the
   app's `/auth/confirm` handler using the one-time token hash and the correct `type` (`invite` or
   `magiclink`). For example, an invite link can use:
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=%2Fresident-documents`.
   The sign-in template uses the same path with `type=magiclink`. This app verifies those tokens,
   checks invitation expiry/single-use state, and only then activates membership.

Admins can issue seven-day invitations and revoke pending invitations or resident memberships at
`/admin`. Inactive membership immediately blocks page/API requests even if an old auth session
exists. Existing signed download URLs are valid for at most 60 seconds.

To publish a private document, upload its file in Supabase Storage to the private
`resident-documents` bucket, then insert a metadata row in `resident_documents` with its exact
`object_path`, title, and optional description. The app lists metadata only on
`/resident-documents` for active residents; the download route re-checks membership and creates a
60-second signed URL. Do not put resident files in `public/` or expose the service-role key to a
browser. Public `/residents` and `/api/search-data` do not read this table or expose its metadata.

If Supabase is not configured, public pages continue to work, but resident operations fail closed
instead of serving protected content without authorization.
