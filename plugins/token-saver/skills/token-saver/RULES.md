# The rules

Each rule lowers what is carried (its size) or how long it is carried (the steps after it), and keeps every check. The figures come from a measured build of 10 3D designs by 25 helper agents in Claude Code: 3,411 steps, 1.55 billion tokens re-read from cache.

## 1. Short runs with hand-offs

**Default:** about 80 steps per helper run.

**Why:** nothing leaves a conversation while it runs, so every step re-reads everything before it. Doubling a run's length roughly quadruples what it re-reads. In the measured build, one 274-step run reached 890k tokens and re-read 150 million, more than three other runs together.

**How:**
- Split the work into phases (build, polish, content, review), one fresh agent each.
- Each phase ends by writing a half-page hand-off note: done, open, decisions, files, anything invented.
- The next agent reads the files and the note, not the old conversation.

**Quality:** the work and the checks are the same; only the conversations are smaller.

## 2. Fresh, small agents for fixes

**Default:** reopen an earlier agent only while its conversation is under about 200k tokens.

**Why:** reopening a long run to fix one thing makes every step of the fix re-read the whole run. In the measured build, a one-drawing fix reopened a helper whose conversation was already 650k tokens; its 44 steps re-read about 30 million tokens.

**How:** brief a new agent with the exact change, where it shows (a screenshot path or a line), the files, and the check that proves it.

**Quality:** a fresh agent with a precise brief tends to do the targeted fix better, not worse.

## 3. Search, don't read whole; summaries, not dumps

**Default:** read only the lines you need.

**Why:** a file read stays in the conversation for the rest of the run. In the measured build, reading earlier work in full was 12% of all re-reading, and shell output (file dumps, script logs) another 10%.

**How:**
- Search (Grep) for the function or pattern, then read just that range.
- Reference docs say "search it for what you need; don't read it whole".
- Scripts print counts, pass or fail, and the first error, and write long logs to a file.

**Quality:** the agent still sees what it needs; it just doesn't carry what it doesn't.

## 4. Smaller screenshots

**Default:** half size (720 × 450) while working, and full size only for the final look.

**Why:** a full-size 1440 × 900 screenshot is about 1.7k tokens, carried by every later step. The measured build took 1,472 screenshots, 9% of all re-reading. In the coordinating session, images were about a quarter.

**How:**
- Shoot at half size to check composition, and crop for detail.
- Let text checks decide anything that isn't visual: counts, sizes, overlaps, console errors.
- The final shots a person reviews stay full size.

**Quality:** final visual review is unchanged.

## 5. Lowest effort that keeps quality

**Default:** the lowest reasoning effort that gives the same result. If the work falls short, the redo goes to a fresh agent one level higher, not a repeat at the same level.

**Why:** an agent's own reasoning and code are the largest thing it carries: 38% of all re-reading in the measured build, and over 60% across a whole project. Less reasoning on routine steps means less to carry.

**How:**
- Routine steps (wiring, running checks, renaming, rendering) run at low or medium effort.
- Design, modelling and hard debugging run at high effort.
- Keep the same model; only the effort changes. A smaller model doesn't use fewer tokens for the same work, and it risks quality.

**Quality:** guarded by the redo rule.

## 6. Lean agent types

**Default:** standing rules and only the needed tools in the agent type.

**Why:** every step starts with the instructions and tool definitions. A general-purpose helper in the measured build started about 86k tokens in before doing anything. A dedicated type with only file and shell tools started at 9k. Rules repeated in every brief are also paid on every step.

**How:** copy `agents/builder.md` and `agents/fixer.md` into the project's `.claude/agents/`. Each lists only the tools it needs and already holds the rules every brief repeats (which files are theirs, screenshot size, step cap, hand-off). Add the project's own standing rules, such as its stack or test command, so no brief has to repeat them. The brief then holds only what is specific.

**Quality:** the rules are the same, stated once.

## 7. Shared code instead of copies

**Why:** when each new piece copies an earlier one, every agent reads the earlier code in full, writes its own version, and carries both. In the measured build, each design carried its own 1,500–2,000-line copy of the same scene and drawing code.

**How:**
- When a second piece needs the same code, move it into shared code with a short reference (what it exports, its options), and have new pieces import it.
- Prove the move changed nothing: compare before and after.

**Quality:** usually better: a fix in shared code reaches every piece at once.
