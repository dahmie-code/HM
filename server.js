server.js:
const http = require('http');
const fs = require('fs');
const path = require('path');

const HOST = '0.0.0.0';
const PORT = 3000;

// MIME-type dictionary for static asset serving
const MIME_TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
};

const ROOT_DIR = __dirname;

const server = http.createServer((req, res) => {
  // Resolve the requested URL to a file path within our directory.
  // Default to index.html for the root route.
  let urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/') {
    urlPath = '/index.html';
  }

  // Normalize and prevent path traversal outside ROOT_DIR.
  const safePath = path.normalize(path.join(ROOT_DIR, urlPath));
  if (!safePath.startsWith(ROOT_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('403 Forbidden');
    return;
  }

  fs.readFile(safePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found');
      return;
    }

    const ext = path.extname(safePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
});

server.listen(PORT, HOST, () => {
  console.log('HOPE CLINIC SYSTEM ACTIVE -> Network: http://0.0.0.0:3000/');
});
