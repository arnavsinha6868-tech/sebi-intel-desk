# SEBI Grade A 2027 Intelligence Desk — GitHub Pages

This is the GitHub-ready version of the existing HTML desk for the repository
`arnavsinha6868-tech/sebi-intel-desk`. All 22 original embedded study-data collections
are preserved. The website does not depend on a local launcher or any paid external service.

## One-time setup

1. Sign in to GitHub and open the repository:
   https://github.com/arnavsinha6868-tech/sebi-intel-desk
2. If using GitHub Free, the repository must be **public** to publish via GitHub Pages.
   Review the supplied HTML before publishing: the existing embedded educational
   material (including the PYQ samples) will be readable by anyone. Do not publish
   private data or material that you lack permission to share.
3. Extract the ZIP. Upload the contents of the `SEBI_GitHub_Ready` folder to the repository
   root, not the ZIP itself and not an extra containing folder. The root must contain:
   - `site/index.html`
   - `site/data/state.json`
   - `site/.nojekyll`
   - `scripts/update.py`, `scripts/enrich.py`, `scripts/sources.json`, `scripts/test_update.py`
   - `.github/workflows/sebi-desk.yml`
   - `README.md`
   
   You can use GitHub's Add file > Upload files screen. Drag the contents of the extracted
   folder (including the three subfolders) into it and commit to the main branch. If the
   workflow folder is not included by the upload, use Add file > Create new file, enter
   `.github/workflows/sebi-desk.yml` as the full filename and paste the contents of the
   included workflow file. Keep the `site` and `scripts` directories exactly as supplied.
4. In repository **Settings > Pages**, select **GitHub Actions** as the publishing source.
   If the first Actions run occurred before this setting was enabled, rerun it after enabling Pages.
5. Go to **Actions > Refresh and publish SEBI Desk > Run workflow**, select the default
   `main` branch, and click Run workflow. The workflow tests the parsers, attempts the
   official source checks, commits the persisted JSON and deploys the static website.
6. Once the run completes, open the deployed URL shown under Settings > Pages (expected
   URL if Pages is enabled: https://arnavsinha6868-tech.github.io/sebi-intel-desk/).
   Do not assume the site is live before GitHub reports a successful deployment.

The workflow uses the repository's built-in GITHUB_TOKEN, with contents/pages write
and OIDC permissions for the requested update and deploy job. No user password,
personal access token, external API key, database or billing setup is required.
If a commit fails with a permissions error, verify the repository's Actions workflow
permissions and branch rules; grant write access only to this repository as needed.

## Schedule (IST)

- Current affairs: 07:00, 13:00 and 20:00.
- SEBI Careers and results: 00:00, 04:00, 08:00, 12:00, 16:00 and 20:00.
- Manual: Run workflow in the Actions tab.
- Scheduled workflows may be delayed by GitHub. Public repositories can have scheduled
  workflows disabled after 60 days of inactivity; check Actions if updates stop.

## How the site works

The GitHub runner fetches official HTTPS SEBI, RBI and PIB RSS feeds and listing pages
(including Hindi PIB, SEBI press releases, circulars, vacancies and results).
It checks the source domain, parses available official titles, links, dates and short
feed excerpts, reads linked official HTML and PDFs (up to five pages per PDF), extracts grounded monetary figures, statutory references, dates, vocabulary and related static GK using rules, prioritises likely relevant updates heuristically, and deduplicates
by title and canonical URL. RBI official listing pages are fallbacks for the RSS sources.
No source response can fabricate an examination date or a verified legal interpretation.
Official websites may reject cloud requests or change formats; these failures are
explicitly reported in the Source Health page. Existing records are retained on failure.

`site/data/state.json` stores historical additions, per-source last attempts and successes,
and the most recent collection time. Git commits retain the version history.
The website reads that file using a same-origin relative URL, so the browser does not
fetch the blocked official sources directly. The Load latest updates button reads the
latest published JSON. To request an immediate source collection, run the GitHub Actions workflow.

Original static GK, PYQs, curated legal notes, flashcards and practice questions are unchanged.
Automatically enriched entries include source-grounded study cards, not independently verified or fully AI-curated exam notes. Headline-only cards remain clearly labelled when documents cannot be read; later current-affairs runs retry them. Existing saved card IDs are preserved. Check official notices before using dates, limits, exam pattern
or vacancy figures. Your personal notes and study progress continue to be saved in your browser;
export/import progress to transfer it from an earlier local HTML file.

## Tests run before delivery

- Fourteen Python unit tests: RSS, Careers and listing parsing, fallback, failure handling,
  URL allowlist, deduplication and persistent JSON.
- Mocked JavaScript runtime: published JSON loading, source status, preserved embedded content,
  manual reload and duplicate prevention.
- Workflow YAML parsed and scheduling/deployment steps checked. The actual GitHub Actions
  run, Pages publication, official-source live responses and browser visual layout have not yet
  been verified on the real repository. A first successful run is required to verify deployment.

GitHub Pages and standard GitHub-hosted Actions are free for eligible public repositories.
See GitHub's official docs for current limits and plan details:
https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
https://docs.github.com/en/actions/concepts/billing-and-usage
