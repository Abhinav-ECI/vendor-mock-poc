const express = require('express');
const path = require('path');
const crypto = require('crypto');
const { VENDORS, vendorDisplayName, generateRecordsForVendor } = require('./data/mockData');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// In-memory session tokens per vendor (POC only — not for production use)
const sessions = new Map(); // token -> { vendor, username, createdAt }

// Pre-generate mock datasets once per server start so data is stable during a session
const DATASETS = {};
VENDORS.forEach((v) => {
  DATASETS[v] = generateRecordsForVendor(v);
});

function issueToken(vendor, username) {
  const token = crypto.randomBytes(16).toString('hex');
  sessions.set(token, { vendor, username, createdAt: Date.now() });
  return token;
}

function requireAuth(vendor) {
  return (req, res, next) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    const session = token && sessions.get(token);
    if (!session || session.vendor !== vendor) {
      return res.status(401).json({ error: 'Not authenticated for this vendor' });
    }
    next();
  };
}

// ---- Vendor metadata endpoint (used by the landing page) ----
app.get('/api/vendors', (req, res) => {
  res.json(VENDORS.map((v) => ({ key: v, name: vendorDisplayName(v) })));
});

// ---- Per-vendor login (accepts ANY non-empty username/password — mock only) ----
VENDORS.forEach((vendor) => {
  app.post(`/api/${vendor}/login`, (req, res) => {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password required' });
    }
    const token = issueToken(vendor, username);
    res.json({ token, vendor, vendorDisplayName: vendorDisplayName(vendor), username });
  });

  // ---- Data endpoint each ingestion pipeline would poll ----
  app.get(`/api/${vendor}/quotes`, requireAuth(vendor), (req, res) => {
    res.json({ vendor, vendorDisplayName: vendorDisplayName(vendor), records: DATASETS[vendor] });
  });

  // Convenience: unauthenticated preview (first 3 records) so the schema is easy to inspect
  app.get(`/api/${vendor}/schema-sample`, (req, res) => {
    res.json({ vendor, sample: DATASETS[vendor].slice(0, 3) });
  });
});

app.listen(PORT, () => {
  console.log(`\nVendor mock POC running at http://localhost:${PORT}`);
  console.log(`Landing page: http://localhost:${PORT}/index.html\n`);
  VENDORS.forEach((v) => {
    console.log(`  ${vendorDisplayName(v).padEnd(28)} -> http://localhost:${PORT}/${v}/login.html`);
  });
  console.log('');
});
