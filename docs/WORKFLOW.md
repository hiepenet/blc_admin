# Development Workflow

## Before coding
1. Read the relevant rules and inspect the codebase.
2. Check `git status` and current diffs.
3. Confirm acceptance criteria and identify affected modules.
4. Write a short plan for multi-file or architectural work.

## During coding
- Work in small, reviewable increments.
- Keep changes scoped to the requested task.
- Update tests and docs alongside behavior changes.
- Do not overwrite user changes or discard uncommitted work.
- Do not commit, push, deploy, or run destructive database operations unless asked.

## Before completion
1. Review the diff for unrelated changes, secrets, debug code, and accidental generated files.
2. Run relevant checks.
3. Verify environment and migration instructions.
4. Summarize changes and remaining risks.

## Definition of done
- Acceptance criteria are met.
- Relevant tests/checks pass, or limitations are explicitly stated.
- No known secret or unsafe configuration is introduced.
- API/schema changes are documented.
- User-facing behavior includes appropriate loading/error/empty states.
