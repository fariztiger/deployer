import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchBalance } from '../src/lib/scanner/rpc.ts';

const originalFetch = globalThis.fetch;

test('scanner interprets getBalance RPC envelope and reports unavailable data honestly', async () => {
  try {
    const cases = [
      [{ value: 1234567890 }, 1.23456789],
      [{ value: 0 }, 0],
      [{ value: 'bad' }, null],
      [{ unexpected: 1 }, null],
    ];
    for (const [result, expected] of cases) {
      globalThis.fetch = async (_url, options) => {
        assert.equal(JSON.parse(options.body).method, 'getBalance');
        return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result }), {
          status: 200, headers: { 'content-type': 'application/json' },
        });
      };
      assert.equal(await fetchBalance('test-address', 'devnet'), expected);
    }
    globalThis.fetch = async () => { throw new Error('RPC unavailable'); };
    assert.equal(await fetchBalance('test-address', 'devnet'), null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
