const http = require('http');
const { URL } = require('url');

const PORT = process.env.PORT || 8787;

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  try {
    const u = new URL(req.url, `http://localhost:${PORT}`);
    if (u.pathname !== '/proxy') {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Not Found');
    }
    const target = u.searchParams.get('url');
    if (!target) {
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      return res.end('Missing url');
    }
    const upstream = await fetch(target);
    if (!upstream.ok) {
      res.writeHead(upstream.status, { 'Content-Type': 'text/plain' });
      return res.end(`Upstream error ${upstream.status}`);
    }
    const text = await upstream.text();
    res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8' });
    return res.end(text);
  } catch (e) {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    return res.end(String(e?.message || e));
  }
});

server.listen(PORT, () => {
  console.log(`Dev proxy listening on http://localhost:${PORT}/proxy?url=...`);
});
