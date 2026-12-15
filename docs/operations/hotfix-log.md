# Hotfix log

Every hotfix that went straight to `main` (see D-15). Numbers never reset.

| HF | Date | PR | What broke | Root cause | Lesson |
|---|---|---|---|---|---|
| HF-001 | 2026-12-14 | #316 | A critical Next.js advisory affected production (`next` 16.3.4). | The Dependabot npm updater had been failing upstream since at least 2026-12-07, so no update PR was opened. | A dependency bot is not a security check. Run `npm audit` in CI so that a new advisory turns the build red. |

HF-001 is recorded retroactively. It was merged before this process existed, so its branch does not use the `hotfix/` name.
