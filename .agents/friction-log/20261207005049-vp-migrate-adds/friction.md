---
title: 'vp migrate adds release-age bypasses to strict pnpm workspaces'
severity: 'minor'
target: 'voidzero-dev/vite-plus'
---

### Expected Behavior

Vite+ migration should preserve the existing release-age policy for newly introduced dependencies.

### Current Behavior

Vite+ 1.9.0 adds minimumReleaseAgeExclude entries for the Vite+, Oxc, TSRS, and Vitest package families even when minimumReleaseAgeStrict is true and the workspace had no exclusions.

### Minimal Reproducible Example

Set minimumReleaseAgeStrict: true and minimumReleaseAge: 1440 in pnpm-workspace.yaml, declare pnpm 12.26.0, and run vp migrate --no-interactive --no-hooks --no-agent --no-editor. Inspect the workspace YAML for the new exemptions.

### Context

The worker migration removed the generated exemptions and installed with the original aging policy intact.
