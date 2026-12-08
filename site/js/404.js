// 404.js: show the path that wasn't found. (An inline script would break the site's own CSP.)
document.getElementById('p').textContent = location.pathname;
