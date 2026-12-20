# OUTLIER. — multi-page platform

A responsive multi-page creative exhibition and editorial website. It includes a public website, a creator submission form, a private owner dashboard, Supabase SQL security policies, and an Edge Function that publishes artwork only after an authorised owner approves it.

## Pages

- `index.html` — home / featured work
- `pages/explore.html` — searchable artwork archive
- `pages/community.html` — approved community submissions
- `pages/founders-vault.html` — separate founder collection
- `pages/journal.html` — published journal posts
- `pages/exhibitions.html` — published exhibition listings
- `pages/about.html` — platform story
- `pages/privacy.html` — privacy notice draft to complete before accepting submissions
- `pages/submit.html` — public creator application and image upload
- `pages/artwork.html` — individual published artwork detail
- `admin/login.html` and `admin/dashboard.html` — private owner area

## 1. Run it locally

Use VS Code with the Live Server extension or another local static web server. Do not open the HTML files as `file://` URLs because browser storage and routing can behave differently.

Copy `js/config.example.js` to `js/config.js`. Keep `DEMO_MODE: true` until your Supabase project has been configured. The public website can be previewed without the backend, but live submissions and admin functions are unavailable.

## 2. Configure Supabase

1. Create a Supabase project.
2. Open **SQL Editor** and run the complete contents of `supabase/supabase-setup.sql`.
3. In **Authentication → Users**, create your owner user. Use a strong, unique password and enable email confirmation if available.
4. Copy that user's UUID. In SQL Editor, run:

   ```sql
   insert into public.outlier_admins (user_id, role)
   values ('YOUR-AUTH-USER-UUID', 'owner');
   ```

5. Create a Cloudflare Turnstile widget for your deployed domain and copy its site key and secret key. Put the site key in `js/config.js` as `TURNSTILE_SITE_KEY`.
6. Deploy both Edge Functions (`submit-artwork` and `review-submission`). With the Supabase CLI, from this project folder:

   ```bash
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase functions deploy submit-artwork
   supabase functions deploy review-submission
   ```

7. Set the server-only secrets. Replace the hostname examples with the hostname visitors will use (for GitHub Pages, this is usually `yourusername.github.io`; for a custom domain, use that domain too):

   ```bash
   supabase secrets set TURNSTILE_SECRET_KEY=YOUR_TURNSTILE_SECRET_KEY
   supabase secrets set OUTLIER_ALLOWED_HOSTNAMES=yourusername.github.io,yourdomain.com
   ```

   Supabase provides `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in the Edge Function environment. Verify them in your project's Edge Function secrets. The service-role key is a secret and belongs only in the Edge Function environment. Never put it in `js/config.js`, HTML, GitHub, or any browser code.
8. Put your project URL, **anon/public** key and Turnstile site key into `js/config.js`, then set `DEMO_MODE: false`.
Example `js/config.js`:

```js
window.OUTLIER_CONFIG = {
  SUPABASE_URL: "https://YOUR_PROJECT.supabase.co",
  SUPABASE_ANON_KEY: "YOUR_ANON_PUBLIC_KEY",
  TURNSTILE_SITE_KEY: "YOUR_TURNSTILE_SITE_KEY",
  DEMO_MODE: false
};
```

The app connects only when valid Supabase URL/key values are present and `DEMO_MODE` is set to `false`. The submission form also remains disabled until Turnstile is configured.

## 3. Publish the website

The site is static HTML/CSS/JS, so it can be hosted on GitHub Pages, Netlify, or another static host. Upload the entire folder structure, including `js/config.js`. The Supabase URL, anon/public key and Turnstile site key are browser-visible values and are designed to be public; your security must come from Row Level Security and the server-side functions. NEVER place the Supabase service-role key in this folder or any browser code.

For GitHub Pages, use the repository's **Settings → Pages** and publish from the chosen branch and root folder. Test all internal links after deployment. The folder paths are relative so the site can live under a GitHub repository subpath.

## Security model

- Public creators submit through the `submit-artwork` Edge Function, which verifies Cloudflare Turnstile, validates the file signature and size, stores the image in the **private** `outlier-submissions` bucket, and inserts its private submission record.
- Anonymous visitors have no storage upload/read/list policy and cannot query private submission rows.
- Public pages can read only sanitised rows in `public_artworks`, `founder_artworks`, and published editorial rows.
- Approval is performed by an Edge Function. It verifies the caller's Supabase session and checks the caller's UUID against `outlier_admins`, then copies the file from the private bucket to the public artwork bucket and creates the public record.
- The owner dashboard does not contain a service-role key.

## Before accepting public submissions

Because this is a global platform that collects contact details and may receive submissions from younger creators, have a trusted adult help review the legal, privacy and safeguarding requirements before opening it to the public. The policy draft includes an age and permission section, but it is not a substitute for checking the rules that apply in each country.

This is a safer starter security design, not a substitute for a production security review. Before promoting the site, complete `pages/privacy.html` with the real owner identity, contact email, retention period and update date. Have a trusted adult or qualified privacy professional review it, especially because the platform may receive submissions from people in different countries. Test the database and storage policies using a separate non-admin account and a logged-out browser. Add additional rate limiting and abuse monitoring to the submission endpoint, add an appropriate privacy notice and contact process, test upload limits on your deployed project, and decide how long declined submissions and their files should be retained. Consider enabling email notifications using a trusted server-side email provider; the current build shows the submission reference in the browser but does not send email.

## Important behaviour

- There are no creator accounts or artist dashboards.
- Applicant contact details remain private in `artwork_submissions`.
- Community artwork is not public until it is approved.
- Founder artwork is managed separately from community submissions.
- The website includes an editorial manager for journal posts and exhibitions. The privacy page is a draft and must be completed before launch.
- Only JPG, PNG and WEBP files up to 12 MB are accepted by the current form and bucket configuration.
