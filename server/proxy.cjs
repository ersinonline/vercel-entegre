const http = require('http');
const { URL } = require('url');

const PORT = process.env.PORT || 8787;

const server = http.createServer(async (req, res) => {
  // CORS Headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  try {
    const u = new URL(req.url, `http://localhost:${PORT}`);
    
    // Support both /proxy?url=... and direct /trendyol/... mapping if needed
    // For now, let's stick to the query param pattern but robustify it
    let target = u.searchParams.get('url');
    
    if (!target) {
        // Fallback: if path starts with /trendyol, construct the target
        // This is safer/cleaner for the frontend
        if (u.pathname.startsWith('/trendyol/')) {
            // Remove /trendyol prefix and prepend actual API base
            // path: /trendyol/integration/order/... -> https://apigw.trendyol.com/integration/order/...
            const apiPath = u.pathname.replace('/trendyol', '');
            target = `https://apigw.trendyol.com${apiPath}${u.search}`;
        }
    }

    if (!target) {
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      return res.end('Missing url param or invalid path');
    }

    // Forward Headers (Auth is critical)
    const headers = {};
    if (req.headers['authorization']) {
        headers['Authorization'] = req.headers['authorization'];
    }
    if (req.headers['content-type']) {
        headers['Content-Type'] = req.headers['content-type'];
    }

    // DEBUG: Print auth header presence
    console.log('Proxy Auth Header:', req.headers['authorization'] ? 'Present' : 'Missing');

    console.log(`Proxying to: ${target}`);

    // Read body if present
    let body = null;
    if (req.method !== 'GET' && req.method !== 'HEAD') {
        const buffers = [];
        for await (const chunk of req) {
            buffers.push(chunk);
        }
        body = Buffer.concat(buffers);
    }

    const upstream = await fetch(target, {
        method: req.method,
        headers: headers,
        body: body
    });

    // Get response content type or default to json
    const contentType = upstream.headers.get('content-type') || 'application/json';
    res.writeHead(upstream.status, { 'Content-Type': contentType });

    const text = await upstream.text();
    return res.end(text);

  } catch (e) {
    console.error('Proxy Error:', e);
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    return res.end(String(e?.message || e));
  }
});

server.listen(PORT, () => {
  console.log(`Dev proxy listening on http://localhost:${PORT}`);
});