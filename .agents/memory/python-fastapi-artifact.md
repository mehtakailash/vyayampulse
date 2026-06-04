---
name: Python FastAPI artifact setup
description: How to wire a Python FastAPI server as an artifact in the pnpm monorepo
---

The workflow runner does NOT use the workspace root as cwd. The dev run command in artifact.toml must use an absolute path.

**Rule:** Use `bash /home/runner/workspace/artifacts/<name>/start.sh` — never a relative path like `bash artifacts/<name>/start.sh`.

**Why:** Relative path fails with "No such file or directory" because the shell's cwd is not `/home/runner/workspace`.

**How to apply:**
- Write a `start.sh` in the artifact directory using `cd "$(dirname "$0")"` so it self-locates
- In artifact.toml `[services.development]`, set `run = "bash /home/runner/workspace/artifacts/<name>/start.sh"`
- Use `$PORT` env var inside start.sh (artifact system sets it to the localPort value)
- Must call `verifyAndReplaceArtifactToml` — direct writes to artifact.toml are blocked
