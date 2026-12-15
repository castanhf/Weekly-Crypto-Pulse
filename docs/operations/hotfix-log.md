# Hotfix log

Every hotfix that went straight to `main` (see D-15). Numbers never reset.

| HF | Date | PR | What broke | Root cause | Fix | Lesson |
|---|---|---|---|---|---|---|
| HF-001 | 2026-12-14 | #316 | A critical Next.js advisory affected production (`next` 16.3.4). | Dependabot PR #299 (`next` 16.3.4 → 16.4.6) had been open since 2026-11-12 but was never merged. The automated approval with `GITHUB_TOKEN` never worked (see D-13), and no CI step failed on new advisories. | `npm audit fix`, lockfile only: `next` 16.3.4 → 16.5.1, plus `sharp`, `source-map-js`, `ws` and `zod`. | A dependency bot is not a security check. Run `npm audit` in CI so that a new advisory turns the build red, and do not leave security update PRs waiting. |

HF-001 is recorded retroactively. It was merged before this process existed, so its branch does not use the `hotfix/` name.
