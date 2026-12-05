'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

/**
 * Monospace value with a copy affordance — used for signatures, mint
 * addresses, and owners all over the scanner.
 */
export function CopyValue({
  value,
  display,
  className = '',
  tone = 'cyan',
}: {
  value: string;
  display?: string;
  className?: string;
  tone?: 'cyan' | 'slate' | 'emerald';
}) {
  const [copied, setCopied] = useState(false);

  const toneClass =
    tone === 'emerald'
      ? 'text-[#14F195]'
      : tone === 'slate'
        ? 'text-slate-300'
        : 'text-[#00F0FF]';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      // clipboard blocked — the value is still visible to select manually
    }
  };

  return (
    <span className={`inline-flex min-w-0 items-center gap-1 ${className}`}>
      <span className={`sp-break font-mono text-xs ${toneClass}`}>{display ?? value}</span>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? 'Copied' : `Copy ${value}`}
        className="shrink-0 rounded p-0.5 text-slate-500 transition hover:text-white"
      >
        {copied ? (
          <Check className="h-3 w-3 text-[#14F195]" />
        ) : (
          <Copy className="h-3 w-3" />
        )}
      </button>
    </span>
  );
}
