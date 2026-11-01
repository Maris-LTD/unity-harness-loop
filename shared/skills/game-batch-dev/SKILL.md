---
name: game-batch-dev
description: Batch orchestrator for Unity stories - runs readiness, dev, and done sequentially via isolated subagents with zero context bloat, supports supervised, safe-isolated, and autonomous-research modes. Use for "batch dev", "chạy tất cả story", "chạy batch", "run all stories", "dev cả epic".
---

# game-batch-dev

Batch execution orchestrator for Unity studio stories. It automates the full lifecycle (`game-readiness` → `game-dev` → `game-done`) across multiple stories in topological dependency order.

{{#claude}}
To prevent context window bloat and runaway token consumption, this skill runs each story inside an isolated subagent via the `Agent` tool. The main conversation keeps only the high-level progress tracker and the final deliverable report.
{{/claude}}
{{#antigravity}}
To prevent context window bloat and runaway token consumption, this skill runs each story inside an isolated subagent via `invoke_subagent` (with `Workspace: "inherit"`). The main conversation keeps only the high-level progress tracker and the final deliverable report.
{{/antigravity}}

## Modes of Execution

| Mode | Behavior on Blocker / Ambiguity | Failure Policy | Recommended For |
|---|---|---|---|
| **`supervised`** (default) | Pauses and asks the user with {{ask}} | Stops on first broken story (`failFast`) | Active coding sessions with user present |
| **`safe-isolated`** | Marks story as Blocked; skips dependent stories | Reverts dirty changes on compile error to keep Unity clean; continues independent stories | Unattended runs (AFK) |
| **`autonomous-research`** | Researches web / Unity docs / internal memory, picks best-practice solution, logs decision, and continues | Reverts dirty changes on fatal compile failure; continues independent stories | Overnight / full auto-pilot |

## Scripts in this skill

Run helper scripts from **Bash** or **Node**:
- `node <skill dir>/scripts/batch_runner.js [--project dir] [--epic slug] [--mode mode] [--list-only]`
  Scans all story files, parses dependencies (`Dependencies: story-NNN`), and outputs the execution plan sorted in topological order.
- `node <skill dir>/scripts/summarize_batch.js <results.json>`
  Aggregates individual story execution results into a formatted Markdown report (progress badges, Manual QA checklist, Autonomous decisions log, and modified files).

---

## Phase 1: Discovery & Dependency Resolution

1. Identify target stories:
   - If an argument is provided (e.g. `combat`, `--epic combat`), filter stories for that epic.
   - If no argument is provided, read `unity-harness studio status --json` or prompt the user with {{ask}} to pick an Epic or run all pending stories.
2. Run the planner:
   ```bash
   node <skill>/scripts/batch_runner.js --list-only --mode <mode> [--epic <slug>]
   ```
3. Show the planned execution order to the user in a compact table:
   - Order | Story ID | Epic | Type | Dependencies | Current Status

---

## Phase 2: Sequential Subagent Loop

Iterate through the `orderedStories` list one by one:

1. **Check Dependencies:**
   - If any prerequisite dependency of this story failed or was blocked, mark this story as `[SKIPPED - Blocked by dependency]` and proceed to the next story.

2. **Spawn Isolated Subagent:**
{{#claude}}
   - Launch an isolated subagent using the `Agent` tool:
     - Prompt: Follow `references/subagent-prompt.md`. Pass the story ID, story file path, and active `mode`.
{{/claude}}
{{#antigravity}}
   - Launch an isolated subagent using `invoke_subagent`:
     - `TypeName`: `"self"` (or `"gameplay-programmer"` / `"lead-programmer"`)
     - `Role`: `"Story Implementer"`
     - `Workspace`: `"inherit"` (CRITICAL: Must be `"inherit"` so Unity Editor can see the file changes for `compile` and `smoke` verification)
     - `Prompt`: Follow `references/subagent-prompt.md`. Pass the story ID, story file path, and active `mode`.
{{/antigravity}}

3. **Subagent Execution Checklist (Inside Subagent):**
   - Run `game-readiness`: Verify Acceptance Criteria and constraints.
   - Run `game-dev`: Implement code + tests, verify with `unity-harness all`.
   - In `autonomous-research` mode: If technical decisions arise, search docs or web, pick the least-breaking industry standard, log the decision rationale, and proceed.
   - Run `game-done`: Confirm pass criteria and update story file Status to `Complete`.
   - On error: In `safe-isolated` / `autonomous-research` mode, run `git restore` if code does not compile to preserve a healthy workspace.
   - Return **ONLY** the compact JSON result payload.

4. **Process Result in Main Conversation:**
   - Parse the JSON payload returned by the subagent.
   - Update in-memory batch results list.
   - Print a 1-line status update (e.g. `[1/5] story-001-player-move: COMPLETE (EditMode pass)`).
   - If story failed in `supervised` mode: Pause and ask user how to proceed.

---

## Phase 3: Final Deliverable & Report

Once all stories are processed:
1. Generate the final report:
   - Call `generateSummaryMarkdown(data)` or run `summarize_batch.js`.
2. Present the final Markdown report to the user:
   - **Progress Overview:** Total completed, blocked, failed, skipped.
   - **Manual QA Checklist:** Explicit steps the user should check in the Unity Editor Game view.
   - **Autonomous Decisions Log:** Full list of decisions made automatically during `autonomous-research`, with rationales and reference links.
   - **Modified Files:** Comprehensive list of files touched.
3. Update `production/session-state/active.md` checkpoint.

