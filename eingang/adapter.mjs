// Demonstration adapters. Use only with fictional fixtures and a local test endpoint.
import { DatabaseSync } from 'node:sqlite';

export function journal(path = ':memory:') {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS jobs (
      external_id TEXT PRIMARY KEY, message TEXT NOT NULL, result TEXT NOT NULL
    ) STRICT;
  `);
  const claim = db.prepare("INSERT INTO jobs VALUES (?,?,?) ON CONFLICT(external_id) DO NOTHING");
  const read = db.prepare("SELECT message, result FROM jobs WHERE external_id=?");
  const update = db.prepare("UPDATE jobs SET result=? WHERE external_id=?");
  return {
    reserve(key, text) {
      // The UNIQUE constraint decides which delivery gets to run the classifier.
      if (claim.run(key, text, JSON.stringify({ status: 'busy' })).changes) return null;
      const row = read.get(key);
      return { text: row.message, ...JSON.parse(row.result) };
    },
    finish(key, data) {
      if (!update.run(JSON.stringify(data), key).changes) throw Error('Missing reservation');
    },
    close() { db.close(); }
  };
}

export function localAdapters(port) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Expected local test port');
  const endpoint = 'http://127.0.0.1:' + port;
  async function send(method, path, body) {
    const response = await fetch(endpoint + path, {
      method, redirect: 'error', signal: AbortSignal.timeout(3000),
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    if (!response.ok) throw Error('Test adapter request failed');
    return response.json();
  }
  const route = id => '/vorgaenge/' + encodeURIComponent(id);
  return {
    model: 'offline-demo',
    classify: body => send('POST', '/v1/responses', body),
    crm: {
      put: (id, body) => send('PUT', route(id), body),
      find: id => send('GET', route(id))
    }
  };
}
