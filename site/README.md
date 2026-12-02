# ericwhatley.com

Static site, no build step. Hosted on Vercel: project Root Directory is `site`, Framework Preset "Other", no build command. Every push to `main` deploys.

## Two views
- **Professional** (default): executive portfolio, rendered by `js/pro.js`.
- **Engineering**: terminal, git-log career, nmap skills, arcade, easter eggs.

`js/mode.js` picks the view before first paint: `?view=engineering` or `?view=professional` in the URL wins, then the visitor's last choice, then professional. Engineering code only starts when that view is entered.

## Editing
- Contact details: `CONFIG` in `js/data.js` (email is stored reversed). Add `github` there to show a GitHub button.
- Keep `.well-known/security.txt` Contact in sync with the email.
- Roles, skills and quotes also live in `js/data.js`. Each role has `projects` (engineering view) and `highlights` (resume bullets, professional view).
- Resume PDF: `assets/Eric-Whatley-Resume.pdf`. Replace the file to update it; the links don't change.
- Clearance: the level stays off the site on purpose (OPSEC). Wording lives in `CONFIG.clearanceNote` and the `<x-redact>` tags in `index.html`.

## Local preview
ES modules don't load from `file://`, so serve the folder:

    python -m http.server 8744 --bind 127.0.0.1

## Notes
- The CSP is set twice: a `<meta>` tag in the page and a header in `vercel.json`, which also adds `frame-ancestors`, HSTS and the other security headers (a meta tag can't send those). Change both together.
- Scores and found easter eggs are kept in the visitor's localStorage only.
