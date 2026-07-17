const crypto = require('crypto');
const { VENDORS, vendorDisplayName, generateRecordsForVendor } = require('../../data/mockData');

// In-memory session store and pre-generated datasets (module-level so warm starts reuse them)
const sessions = new Map(); // token -> { vendor, username, createdAt }
const DATASETS = {};
VENDORS.forEach((v) => {
  DATASETS[v] = generateRecordsForVendor(v);
});

function json(body, status = 200) {
  return { statusCode: status, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

function issueToken(vendor, username) {
  const token = crypto.randomBytes(16).toString('hex');
  sessions.set(token, { vendor, username, createdAt: Date.now() });
  return token;
}

exports.handler = async function (event, context) {
  const queryPath = (event.queryStringParameters && event.queryStringParameters.path) || '';
  const method = event.httpMethod || 'GET';
  const headers = event.headers || {};

  // Normalize path parts
  const parts = queryPath.split('/').filter(Boolean);

  // GET /api/vendors
  if (queryPath === 'vendors' || (parts.length === 1 && parts[0] === 'vendors')) {
    return json(VENDORS.map((v) => ({ key: v, name: vendorDisplayName(v) })));
  }

  // Expect vendor in first segment
  const vendor = parts[0];
  if (!VENDORS.includes(vendor)) {
    return json({ error: 'Unknown vendor' }, 404);
  }

  const action = parts[1] || '';

  // POST /api/<vendor>/login
  if (action === 'login' && method === 'POST') {
    let body = {};
    try { body = event.body ? JSON.parse(event.body) : {}; } catch (e) { return json({ error: 'Invalid JSON' }, 400); }
    const { username, password } = body || {};
    if (!username || !password) return json({ error: 'Username and password required' }, 400);
    const token = issueToken(vendor, username);
    return json({ token, vendor, vendorDisplayName: vendorDisplayName(vendor), username });
  }

  // GET /api/<vendor>/quotes (requires Authorization: Bearer <token>)
  if (action === 'quotes' && method === 'GET') {
    const header = headers.authorization || headers.Authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    const session = token && sessions.get(token);
    if (!session || session.vendor !== vendor) return json({ error: 'Not authenticated for this vendor' }, 401);
    return json({ vendor, vendorDisplayName: vendorDisplayName(vendor), records: DATASETS[vendor] });
  }

  // GET /api/<vendor>/schema-sample
  if (action === 'schema-sample' && method === 'GET') {
    return json({ vendor, sample: DATASETS[vendor].slice(0, 3) });
  }

  return json({ error: 'Not found' }, 404);
};
