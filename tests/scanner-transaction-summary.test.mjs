import assert from 'node:assert/strict';
import test from 'node:test';
import bs58 from 'bs58';
import { summarizeTransaction, PM_AMM_PROGRAM_ID } from '../src/lib/scanner/transactionSummary.ts';

const baseTx = (instruction, logs = []) => ({
  slot: 1,
  blockTime: 0,
  transaction: { signatures: ['sig'], message: { accountKeys: [], recentBlockhash: '', instructions: [instruction] } },
  meta: { err: null, fee: 0, preBalances: [], postBalances: [], logMessages: logs, innerInstructions: [] },
});

test('Scanner identifies pm-AMM swaps, their direction and YES/NO mint accounts', () => {
  const data = bs58.encode(Buffer.from([248, 198, 158, 145, 225, 117, 135, 200, 4, ...Array(16).fill(0)]));
  const result = summarizeTransaction(baseTx({
    programId: PM_AMM_PROGRAM_ID,
    accounts: ['signer', 'market-pda', 'collateral', 'yes-mint', 'no-mint'],
    data,
  }, ['Program log: Instruction: Swap']));
  assert.equal(result.title, 'Swap · YES → NO');
  assert.equal(result.marketPda, 'market-pda');
  assert.equal(result.yesMint, 'yes-mint');
  assert.equal(result.noMint, 'no-mint');
});

test('Scanner extracts the market question from initializeMarket instruction data', () => {
  const name = Buffer.from('Will it rain tomorrow?');
  const data = bs58.encode(Buffer.concat([
    Buffer.from([35, 35, 189, 193, 155, 48, 170, 203]),
    Buffer.alloc(16),
    Buffer.from([name.length, 0, 0, 0]),
    name,
    Buffer.alloc(2),
  ]));
  const result = summarizeTransaction(baseTx({
    programId: PM_AMM_PROGRAM_ID,
    accounts: ['authority', 'market-pda', 'collateral', 'yes-mint', 'no-mint'],
    data,
  }, ['Program log: Instruction: InitializeMarket']));
  assert.equal(result.title, 'Create market');
  assert.equal(result.marketName, 'Will it rain tomorrow?');
});

test('Scanner explains parsed SPL transfers in plain language', () => {
  const result = summarizeTransaction(baseTx({
    program: 'spl-token',
    parsed: { type: 'transferChecked', info: { tokenAmount: { amount: '2500000', decimals: 6, uiAmountString: '2.5' }, mint: 'mint-address' } },
  }));
  assert.equal(result.title, 'Token transfer');
  assert.match(result.description, /2.5 tokens/);
});
