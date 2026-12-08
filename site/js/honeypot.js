// honeypot.js: the page behind /wp-admin, /.env, /.git/config and friends (vercel.json rewrites
// those paths here). Shows a fake version of what the scanner hoped to find. Logs nothing.
import { $, markEgg } from './utils.js';

// Locally there are no rewrites, so /honeypot.html?p=/.env stands in for the real path.
const path = new URLSearchParams(location.search).get('p') || location.pathname;
$('#path').textContent = path;

// Every value here is made up and deliberately unlike a real key, so secret scanners stay quiet too.
const FAKES = [
  [/^\/\.env/, 'You were hoping for production secrets.', `# .env
DATABASE_URL=postgres://nice:try@localhost:5432/nope
SECRET_KEY=this-is-not-the-key-you-are-looking-for
API_TOKEN=rotated-before-you-got-here
ADMIN_PASSWORD=hunter2   # just kidding
HIRE_ERIC=true`],
  [/^\/\.git/, 'You were hoping for the source code and its history.', `[core]
\trepositoryformatversion = 0
\tbare = false
[remote "origin"]
\turl = git@nice-try.invalid:nothing/here.git
[user]
\tname = Not A Secret
# The real repo isn't in the web root. That's the whole lesson.`],
  [/^\/(wp-|xmlrpc)/, 'You were hoping for a WordPress login.', null],
  [/^\/phpmyadmin/i, 'You were hoping for a database admin panel.', null],
];
const [, what, file] = FAKES.find(([re]) => re.test(path)) ?? [null, 'You went looking for something that usually isn’t meant to be public.', null];
$('#what').textContent = what;
if (file) { $('#file').textContent = file; $('#file').hidden = false; $('#headline').textContent = 'Found it. It’s a honeypot.'; }

markEgg('honeypot');
$('#egg').hidden = false;
