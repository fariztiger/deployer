import bs58 from 'bs58';
import type { ScanTransaction, ParsedInstruction } from './rpc';

export const PM_AMM_PROGRAM_ID = 'GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y';

export interface TransactionSummary {
  title: string;
  description: string;
  kind: string;
  marketPda: string | null;
  yesMint: string | null;
  noMint: string | null;
  marketName: string | null;
}

const PM_AMM_LABELS: Record<string, { title: string; description: string }> = {
  InitializeMarket: { title: 'Create market', description: 'A new YES/NO prediction market was initialized on-chain.' },
  InitializeGroupMarket: { title: 'Create market group', description: 'A grouped prediction market was initialized.' },
  Swap: { title: 'Swap', description: 'Prediction-market tokens were exchanged.' },
  ClaimWinnings: { title: 'Claim winnings', description: 'Winning prediction shares were redeemed for collateral.' },
  ClaimLpResiduals: { title: 'Claim LP residuals', description: 'Accrued YES/NO residual tokens were claimed by a liquidity provider.' },
  RedeemPair: { title: 'Redeem YES + NO pair', description: 'Matched YES and NO shares were redeemed for collateral.' },
  DepositLiquidity: { title: 'Add liquidity', description: 'Collateral was deposited into the market liquidity pool.' },
  WithdrawLiquidity: { title: 'Remove liquidity', description: 'Liquidity was withdrawn from the market.' },
  ResolveMarket: { title: 'Resolve market', description: 'The market outcome was resolved on-chain.' },
  Accrue: { title: 'Accrue market', description: 'Time-scaled market liquidity was accrued.' },
};

const TOKEN_ACTIONS: Record<string, { title: string; verb: string }> = {
  transfer: { title: 'Transfer', verb: 'Tokens or SOL were transferred between accounts.' },
  transferChecked: { title: 'Token transfer', verb: 'A checked SPL-token transfer was executed.' },
  mintTo: { title: 'Mint tokens', verb: 'New tokens were minted to an account.' },
  burn: { title: 'Burn tokens', verb: 'Tokens were burned from an account.' },
  createAccount: { title: 'Create account', verb: 'A new on-chain account was created.' },
  closeAccount: { title: 'Close account', verb: 'A token account was closed.' },
  initializeMint: { title: 'Initialize token', verb: 'A token mint was initialized.' },
  approve: { title: 'Approve token delegate', verb: 'A token delegate was approved.' },
};

const SWAP_DIRECTIONS = ['USDC → YES', 'USDC → NO', 'YES → USDC', 'NO → USDC', 'YES → NO', 'NO → YES'];
const INITIALIZE_MARKET_DISCRIMINATOR = [35, 35, 189, 193, 155, 48, 170, 203];
const PM_AMM_DISCRIMINATORS: Record<string, number[]> = {
  InitializeMarket: INITIALIZE_MARKET_DISCRIMINATOR,
  InitializeGroupMarket: [117, 158, 140, 184, 36, 187, 244, 215],
  Swap: [248, 198, 158, 145, 225, 117, 135, 200],
  ClaimWinnings: [161, 215, 24, 59, 14, 236, 242, 221],
  ClaimLpResiduals: [245, 137, 197, 230, 204, 93, 183, 28],
  RedeemPair: [157, 102, 125, 192, 31, 48, 165, 114],
  DepositLiquidity: [245, 99, 59, 25, 151, 71, 233, 249],
  WithdrawLiquidity: [149, 158, 33, 185, 47, 243, 253, 31],
  ResolveMarket: [155, 23, 80, 173, 46, 74, 23, 239],
  Accrue: [23, 76, 128, 149, 229, 247, 72, 228],
};

function decodeCreateMarketName(data?: string): string | null {
  if (!data) return null;
  try {
    const bytes = bs58.decode(data);
    if (bytes.length < 32 || !INITIALIZE_MARKET_DISCRIMINATOR.every((value, index) => bytes[index] === value)) return null;
    const nameLength = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(24, true);
    if (nameLength < 1 || nameLength > 200 || bytes.length < 28 + nameLength) return null;
    return new TextDecoder().decode(bytes.slice(28, 28 + nameLength));
  } catch { return null; }
}

function allInstructions(tx: ScanTransaction): ParsedInstruction[] {
  const outer = tx.transaction.message.instructions;
  const inner = (tx.meta?.innerInstructions ?? []).flatMap((row) => row.instructions);
  return [...outer, ...inner];
}

function instructionNameFromData(data?: string): string | null {
  if (!data) return null;
  try {
    const bytes = bs58.decode(data);
    return Object.entries(PM_AMM_DISCRIMINATORS).find(([, discriminator]) => discriminator.every((byte, index) => bytes[index] === byte))?.[0] ?? null;
  } catch { return null; }
}

function decodedSwapDirection(data?: string): string | null {
  if (!data) return null;
  try {
    const bytes = bs58.decode(data);
    if (bytes.length < 9) return null;
    const direction = SWAP_DIRECTIONS[bytes[8]];
    return direction ?? null;
  } catch {
    return null;
  }
}

function humanizeParsedInstruction(ix: ParsedInstruction): { title: string; description: string } | null {
  const type = ix.parsed?.type;
  if (!type) return null;
  const action = TOKEN_ACTIONS[type];
  if (!action) return null;
  const info = ix.parsed?.info ?? {};
  const tokenAmount = typeof info.tokenAmount === 'object' && info.tokenAmount
    ? info.tokenAmount as { uiAmountString?: unknown; amount?: unknown; decimals?: unknown }
    : null;
  const mint = typeof info.mint === 'string' ? info.mint : null;
  const rawAmount = tokenAmount?.uiAmountString ?? info.lamports ?? tokenAmount?.amount ?? info.amount;
  const amountNumber = typeof rawAmount === 'string' || typeof rawAmount === 'number' ? Number(rawAmount) : NaN;
  const decimals = typeof tokenAmount?.decimals === 'number' ? tokenAmount.decimals : typeof info.decimals === 'number' ? info.decimals : null;
  const amount = Number.isFinite(amountNumber)
    ? info.lamports !== undefined
      ? `${(amountNumber / 1e9).toFixed(4)} SOL`
      : decimals !== null && !tokenAmount?.uiAmountString
        ? `${(amountNumber / 10 ** decimals).toLocaleString('en-US', { maximumFractionDigits: 6 })} tokens`
        : `${amountNumber.toLocaleString('en-US', { maximumFractionDigits: 6 })}${mint ? ' tokens' : ''}`
    : null;
  const suffix = amount ? ` Amount: ${amount}${mint ? ` (${mint.slice(0, 5)}…${mint.slice(-4)})` : ''}.` : '';
  return { title: action.title, description: `${action.verb}${suffix}` };
}

export function summarizeTransaction(tx: ScanTransaction): TransactionSummary {
  const instructions = allInstructions(tx);
  const pmInstruction = instructions.find((ix) => ix.programId === PM_AMM_PROGRAM_ID);
  const logNames = (tx.meta?.logMessages ?? [])
    .map((line) => line.match(/Program log: Instruction: ([A-Za-z0-9]+)/)?.[1])
    .filter((name): name is string => Boolean(name));
  const loggedPmName = logNames.find((name) => PM_AMM_LABELS[name] || Object.keys(PM_AMM_LABELS).some((known) => known.toLowerCase() === name.replace(/[_-]/g, '').toLowerCase()));
  const pmName = loggedPmName
    ? Object.keys(PM_AMM_LABELS).find((known) => known.toLowerCase() === loggedPmName.replace(/[_-]/g, '').toLowerCase()) ?? null
    : pmInstruction ? instructionNameFromData(pmInstruction.data) : null;

  if (pmName && pmInstruction) {
    const action = PM_AMM_LABELS[pmName];
    const direction = pmName === 'Swap' ? decodedSwapDirection(pmInstruction.data) : null;
    const accounts = pmInstruction.accounts ?? [];
    return {
      title: direction ? `Swap · ${direction}` : action.title,
      description: direction
        ? `The signer swapped ${direction} through the Sovereign pm-AMM. Exact wallet balance changes are listed below.`
        : action.description,
      kind: 'pm-AMM',
      marketPda: accounts[1] ?? null,
      yesMint: accounts[3] ?? null,
      noMint: accounts[4] ?? null,
      marketName: pmName === 'InitializeMarket' ? decodeCreateMarketName(pmInstruction.data) : null,
    };
  }

  const parsed = instructions.map(humanizeParsedInstruction).find(Boolean);
  if (parsed) return { ...parsed, kind: 'Solana', marketPda: null, yesMint: null, noMint: null, marketName: null };

  return {
    title: 'Solana transaction',
    description: 'Transaction instructions and verified balance changes are shown below.',
    kind: 'Solana',
    marketPda: null,
    yesMint: null,
    noMint: null,
    marketName: null,
  };
}
