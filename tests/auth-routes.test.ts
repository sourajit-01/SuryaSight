import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { GET as callback } from '../app/auth/callback/route';
import { GET as confirm } from '../app/auth/confirm/route';
import { POST as logout } from '../app/auth/logout/route';
import { GET as scenarios } from '../app/api/scenarios/route';
import { GET as profile } from '../app/api/profile/route';
import { GET as presets } from '../app/api/tariff-presets/route';

const home = 'https://suryasight.example';

test('invalid or missing callback data cannot create a session or send the visitor off-site', async () => {
  const result = await callback(new NextRequest(home + '/auth/callback?next=%2F%2Felsewhere.test'));
  assert.equal(result.status, 303);
  assert.equal(result.headers.get('location'), home + '/login?error=link&next=%2Fdashboard');
  assert.equal(result.headers.get('set-cookie'), null);
  assert.equal(result.headers.get('cache-control'), 'no-store');
  const reset = await callback(new NextRequest(home + '/auth/callback?intent=recovery&error=access_denied'));
  assert.equal(reset.headers.get('location'), home + '/forgot-password?error=link');
  assert.equal(reset.headers.get('set-cookie'), null);

  const token = await confirm(new NextRequest(home + '/auth/confirm?token_hash=invalid&type=unexpected&next=/calculator'));
  assert.equal(token.headers.get('location'), home + '/login?error=link&next=%2Fcalculator');
  assert.equal(token.headers.get('set-cookie'), null);
});

test('cross-origin POST cannot sign someone out', async () => {
  const request = new NextRequest(home + '/auth/logout', { method: 'POST', headers: {origin:'https://elsewhere.test'} });
  const result = await logout(request);
  assert.equal(result.status, 403);
  assert.equal(result.headers.get('set-cookie'), null);
});

test('offline deployment rejects protected data actions instead of claiming a session', async () => {
  const keys = ['NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY','NEXT_PUBLIC_SUPABASE_ANON_KEY'];
  const saved = keys.map(k => process.env[k]);
  for (const key of keys) delete process.env[key];
  try {
    assert.equal((await scenarios()).status, 503);
    assert.equal((await profile()).status, 503);
    assert.equal((await presets(new Request(home + '/api/tariff-presets?scope=admin'))).status, 503);
    const publicPresets = await presets(new Request(home + '/api/tariff-presets'));
    assert.equal(publicPresets.status, 200);
    assert.deepEqual(await publicPresets.json(), { presets: [], configured: false });
  } finally {
    keys.forEach((key,i) => { if (saved[i] === undefined) delete process.env[key]; else process.env[key] = saved[i]; });
  }
});
