# Rollback runbook — pre-gate-fix

Created before wiring real Solscan data into the pump.fun safety gates.

## Known-good baseline

| Item | Value |
|---|---|
| Branch | `arena/ba79b331-deployer` |
| Commit | `cd401de` |
| Git tag | `pre-gate-fix` |
| Backup branch | `backup/pre-gate-fix` |
| Production deployment (`tsp.sp`), pre-gate-fix | `dpl_GkuwwLPYpeE5wAYooeGESx9PFL4s` |
| Production deployment (`tsp.sp`), gate-fix live | `dpl_3wJJKY2CW1XD7CcSZREbZLR4aAab` |
| Production URL | https://tspsp.vercel.app |
| Deploy status at baseline | READY, promoted, `aliasAssigned` set |

Verified working at this baseline (just now):
- `GET /api/rpc` → `{"configured":{"mainnet":true,"devnet":true}}`
- `GET /api/pumpfun/enrich` → `solscanEnriched:true`, `top10HoldersPct:32.5`, `holderCount:224`
- `GET /api/pumpfun/live` → `source:"DEXSCREENER_LIVE"`
- `GET /api/crowdfund` → `fallback:false`

## Files backed up

`backups/pre-gate-fix/` holds byte-identical copies of every file the gate change
may touch:

| Backup file | Restores to |
|---|---|
| `pumpfun-live.route.ts` | `src/app/api/pumpfun/live/route.ts` |
| `pumpfun-enrich.route.ts` | `src/app/api/pumpfun/enrich/route.ts` |
| `scoring.ts` | `src/lib/screener/scoring.ts` |
| `types.ts` | `src/lib/screener/types.ts` |
| `TradingTerminal.tsx` | `src/components/TradingTerminal.tsx` |

## Rollback options, cheapest first

### 1. Restore just the changed files (keeps any unrelated work)
```bash
./backups/rollback.sh code
npx tsc --noEmit && npm run build
```

### 2. Nuke everything back to the tag
```bash
./backups/rollback.sh git
git push --force-with-lease origin arena/ba79b331-deployer
```

### 3. Restore the live site without touching code
The previous deployment is still retained by Vercel. Redeploy it:

```
create_deployment with deployment_id = dpl_GkuwwLPYpeE5wAYooeGESx9PFL4s
(gate-fix live deployment is dpl_3wJJKY2CW1XD7CcSZREbZLR4aAab)
```

Or in the dashboard: Deployments → `dpl_GkuwwLP…` → "Promote to Production".

This is the fastest lever if the site — not the repo — is what broke.

### 4. Check what drifted
```bash
./backups/rollback.sh status
```

## Guardrails for the gate change

The previous attempt broke the build and thinned the data. Before shipping again:

1. **Never replace a value with `null` in the response shape.** Add a
   `*Confidence` / `*Source` field instead, so the UI can render "—" while the
   numeric field keeps its old default. This prevents "less data, uninteresting".
2. **Keep the simulator fallback.** If a token has no enrichment, it must still
   produce a scoreable row, not disappear from the table.
3. **Verify build before deploying:** `npx tsc --noEmit && npm run build`.
4. **Deploy to a Preview target first**, not production, and curl the endpoints.
5. **Do not exceed the enrich API budget.** Gate data comes from
   `/api/pumpfun/enrich`, which costs one Solscan call per mint. Fanning it out
   across 12 tokens on every render will rate-limit. Batch or cache instead.

## Hard-coded values this change targets

`src/app/api/pumpfun/live/route.ts` lines ~123–126 currently ship literals:

```ts
devHoldingPct: 1.4,
bundlerPct: 5.5,
top10ExclCurveLpPct: 16.5,
uniqueBuyers5m: Math.max(6, Math.round(buys5m * 0.85)),
```

Real value observed for `$FUNNY` via enrich: `top10HoldersPct: 32.5`
— i.e. the literal 16.5 understates concentration by roughly half.
