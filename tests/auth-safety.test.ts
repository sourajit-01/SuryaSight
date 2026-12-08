import { test } from 'node:test';
import assert from 'node:assert/strict';
import { safeNext } from '../app/auth/safe-next';

test('auth redirects retain the calculator journey without putting inputs in URLs', () => {
  assert.equal(safeNext('/calculator'), '/calculator');
  assert.equal(safeNext('/calculator?sample=1&bill=300'), '/calculator');
  const scenario = '12345678-1234-1234-1234-123456789abc';
  assert.equal(safeNext('/calculator?scenario=' + scenario + '&rate=12'), '/calculator?scenario=' + scenario);
  assert.equal(safeNext('/calculator?scenario=%3Cscript%3E'), '/calculator');
});

test('auth protects against cross-origin and unexpected redirect targets', () => {
  for (const value of [undefined,null,'','javascript:foo','https://example.com','//example.com','/\\example.com','/%2f%2fexample.com','/api/scenarios','/reset-password','/admin?next=//example.com','/\r\nAdministrator']) {
    assert.equal(safeNext(value), value === '/admin?next=//example.com' ? '/admin' : '/dashboard');
  }
  assert.equal(safeNext('/settings#not-a-destination'), '/settings');
});
