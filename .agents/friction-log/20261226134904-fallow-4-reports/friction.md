---
title: 'Fallow 4 reports near clones without counting them in duplication gates'
severity: 'minor'
target: 'fallow-rs/fallow'
---

The v4 migration reports that near matches are excluded from duplication percentage and findings gates, even with duplication.near enabled, the existing 5e-324 threshold, and --fail-on-findings. To retain the v3 zero-debt policy, the CI gate reads near_clone_groups from the native v4 duplication JSON report and blocks nonempty results. The v4 gate continues to block token-matched clone groups directly.
