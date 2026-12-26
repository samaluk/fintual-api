# Fallow

Fallow is a strict zero-debt gate: every unignored finding blocks delivery.
There are no identity or regression baselines. `.fallowrc.json` owns analysis
policy. `package.json` owns the exact CLI version and the three project commands.
The CLI and type-aware companion are pinned to the same version. Use the
installed binary through `pnpm exec fallow`. Setup follows the
[official Fallow documentation](https://docs.fallow.tools).

## Gate and hooks

`vp run fallow:ci` runs three checks.

1. `fallow audit --coverage coverage/coverage-final.json` checks changed files
   with `audit.gate: all` and `audit.failOnFindings: true`, including warnings
   that count toward the audit verdict.
2. `FALLOW_COVERAGE=coverage/coverage-final.json fallow --format human --fail-on-findings`
   checks dead code, architecture, duplication, and health across the repository.
   It requires complete type-aware evidence and blocks findings in every output format.
3. `fallow duplication --near --format json --quiet --no-fragments` feeds the
   native report to `bin/check-fallow-near-clones.mjs`. Fallow v4 treats near
   clones as advisory and excludes them from its native duplication gate. The
   checker fails on near clones or an invalid report.

The configuration retains the `duplication.threshold` of `5e-324`. Reviewed
`ignoredClones` are removed before Fallow computes the percentage. The
[v3 gate proof](fallow-zero-debt-proof.md) records why the original gate needed
the positive floor and human output.

`hk.pkl` remains the only hook manager. Pre-commit formats and lints staged
TypeScript, re-stages safe fixes, and runs
`vp run fallow:audit:staged` against the staged index, not unstaged
working-tree edits. Pre-push generates real test coverage before running
`fallow:ci`, alongside the repository's formatting, linting, and type checks. Full verification belongs
at this hook boundary; focused diagnostic probes are appropriate during changes.

| Command | Purpose |
| --- | --- |
| `vp run fallow:audit:staged` | Coverage-free staged-index audit used by hk |
| `vp run fallow:audit` | Coverage-aware audit against the branch base |
| `vp run fallow:ci` | Covered changed-file audit and full-repository gate |

Coverage-aware commands require `coverage/coverage-final.json` from Vitest.
Missing explicit coverage is an analyzer error, not a fallback to estimated
coverage. Audit base discovery honors `FALLOW_AUDIT_BASE`, then the merge base
against the upstream or remote default. CI pins the base explicitly.

## Enforced policy

- Dead code, dependency placement, unresolved imports, duplicate exports,
  circular dependencies, re-export cycles, architecture boundaries, entry-file
  exports, private type leaks, and stale suppressions.
- Type-aware analysis of `tsconfig.fallow.json`, with completeness required.
- Loose matching with v3 semantic normalization, plus near-duplicate detection
  at two occurrences, eight lines, and 60 tokens.
  Two reviewed fingerprint/count exceptions cover distinct tagged-error
  declaration sequences in the Actual and Fintual adapters. Keep
  `dup:daab9adad04af01f:2` (Actual error declarations) and `dup:ab4329d1c79a6501:2`
  (Fintual error declarations). Their nominal tags, payloads, and retry semantics
  define distinct adapter contracts. The fingerprints and occurrence counts
  limit each exception to its reviewed declaration group.
- Health limits: cyclomatic 13, cognitive 15, CRAP 30, and unit size 60.
  Real Istanbul coverage feeds CRAP scoring.
- Architecture boundary coverage for every analyzed source file.

Security candidates and structural coverage gaps remain advisory. Runtime
coverage, security gates, feature flags, CSS analysis, and rule packs are not
added merely because newer Fallow releases support them.

## CI and version maintenance

The four required jobs in `.github/workflows/pr-check.yml` remain:

- **Lint, typecheck & format** runs static checks.
- **Test with coverage** runs tests once and uploads Istanbul coverage.
- **Fallow gate** runs the same `fallow:ci` command as pre-push.
- **Fallow PR review** runs the official Action's audit using the shared coverage,
  then renders a compact sticky summary, Check Run, inline comments, and review
  guidance from that result. SARIF is disabled by default.

The Action reads the exact Fallow version from `package.json` and provisions
its matching type-aware companion automatically from `.fallowrc.json`. Gate,
semantic/near duplication, and type-aware policy also come from that config.
The immutable Action release pin must stay aligned with the package; Renovate
groups their updates. The agent skill symlink under `.agents/skills/fallow`
always reads the installed package's guidance. Run `pnpm exec fallow setup agent status`
after upgrades. The existing pointer can be reported as foreign because the
package's skill lacks the installer's managed marker; that is not a stale skill. Keep the symlink rather
than replacing it with a copied skill or overwriting unrelated agent setup.

The review job must expose npm's global bin prefix on `PATH` after pnpm runtime
setup. Removing that step with the pinned 3.44.0 Action caused `analyze.sh` to
fail with `fallow: command not found` in PR #742; keep it until the Action handles
this runtime's installation path itself. It does not alter analysis policy.

`.github/workflows/fallow-drift.yml` runs the same covered gate once per unique
`package.json`/`pnpm-lock.yaml` content hash, on qualifying `main` pushes or manual
dispatches against `main`. Its dependency-keyed success marker is cached only after
a frozen install, fresh coverage, and a passing gate; failures remain retryable. No cron
is needed for an exactly pinned analyzer. Frozen installation resolves the CLI;
there is no lockfile-text version parser. Dependency changes can trigger extra
scans, never fewer than the old version-only key. See the original
[drift workflow evidence](fallow-drift-proof.md) for the gate's failure contract.

Fallow packages follow the one-day release-age window in `pnpm-workspace.yaml`.
If staggered publishes leave a Renovate PR with only part of the group, wait
until the CLI, companion, and Action are all eligible and update them together.
Frozen installs still use the committed lockfile; the drift workflow never
resolves an upgrade itself.

## Repository-specific configuration

| Zone | Patterns | May import |
| --- | --- | --- |
| `adapter-actual` | `src/actual/**` | `shared` |
| `adapter-fintual` | `src/fintual/**` | `shared` |
| `shared` | `src/env.ts`, `src/log.ts`, `src/logging.ts`, `src/log-test-fixtures.ts`, `src/performance-snapshot.ts` | No extra zone rule |
| `app` | `src/*.ts` | `shared` and both adapters |
| `tooling` | `vite.config.ts` | No other zones |

`requireAllFiles: true` rejects unclassified source files. `bin/**` is an
intentional tooling exclusion. Other explicit entries
and exceptions represent usage the analyzer cannot infer:

- `bin/**/*.mjs` includes shell/runtime-invoked helper modules.
- `bin/fintual-goal-performance.graphql` is loaded through `fs`.
- `@effect/language-service` names the TypeScript plugin implemented by
  `@effect/tsgo`'s compiler wrapper. Fallow finds `@effect/tsgo` through the
  `effect-tsgo` binary in the `check` script.
- `if`, `then`, and `fi` are shell keywords in the `prepare` script that patches
  the workspace TypeScript SDK for VS Code. The exact exceptions account for
  Fallow reporting these keywords as unlisted binaries.

## Investigation

Use native commands instead of maintaining package aliases for each operation:

```bash
pnpm exec fallow config show
pnpm exec fallow setup recommend
pnpm exec fallow setup type-aware status
pnpm exec fallow dead-code --trace src/env.ts:SomeExport
pnpm exec fallow dead-code --type-aware --symbol-impact src/env.ts:SomeExport
pnpm exec fallow dead-code --trace-dependency <name>
pnpm exec fallow duplication --trace src/file.ts:<line>
pnpm exec fallow health --hotspots --targets --ownership --no-findings-gate
pnpm exec fallow guard <files>
pnpm exec fallow project suppressions
pnpm exec fallow explain unused-export
pnpm exec fallow fix --dry-run
```

Capture `fallow config show --format json --quiet` before and after setup
changes and compare the resolved policy.

Trace exact consumers before deleting code or dependencies. Partial semantic
evidence is not deletion proof. For machine inspection, follow the installed
skill's JSON guidance and inspect findings and exit status. Read
`pnpm exec fallow schema` for the current exit-code contract.
