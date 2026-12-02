---
name: token-saver
description: Keeps Claude Code's token use down on long or agent-heavy work without lowering quality. It covers short helper runs with hand-offs, fresh small agents for fixes, searching instead of reading whole files, smaller screenshots, the lowest effort that keeps quality, lean agent types and shared code, and it has a report of where a project's tokens went. Use when planning work that will run many steps or hand work to helper agents, or when the user asks to cut tokens, cost or usage, or asks where their tokens went.
---

# Token Saver

On long work, most tokens are not spent writing anything new. Every step re-reads the whole conversation so far, so anything in a conversation is **carried**: it costs its size again on every later step, until the conversation ends or is compacted. On one measured 25-agent build, re-reading was 63% of the cost, writing context to the cache 21%, and new output 16%.

So the cost of anything = its size × the steps that carry it. Every rule here shrinks one of those two numbers while keeping the same checks and the same result.

## Steps

1. **Plan in phases.** Before work that will run long or use helper agents, split it into phases that one agent can finish in about 80 steps: for example build, polish, content, review. Each phase ends by writing a short hand-off note: what's done, what's open, decisions, files. The next phase starts fresh from the files and that note.

   Done when every phase has an owner, a stopping point and a note path.

2. **Brief helpers short.**
   - Standing rules live in the agent type (copy `agents/builder.md` and `agents/fixer.md` into the project's `.claude/agents/`), with only the tools it needs.
   - The brief holds only what is specific to this phase: the goal, the files, the facts, and what done looks like.
   - Run each helper at the lowest effort that keeps the quality; if its work falls short, the redo goes to a fresh agent one level higher.

   Done when the brief fits on a screen.

3. **Work lean.** In every run:
   - Search for the lines you need instead of reading whole files, and never read another copy of code to learn a technique.
   - Have commands print summaries (counts, pass or fail, the first error), not whole files or logs.
   - Take half-size screenshots or crops while working, and full size only for the final look.
   - Let text checks decide anything that isn't visual.

4. **Fix fresh.** A fix after review goes to a new, small agent given the exact change and the files. Reopen an earlier agent only while its conversation is still under about 200k tokens.

5. **Share, don't copy.** When several pieces of work need the same code, make it shared code once, instead of each piece reading and copying an earlier one.

6. **Measure on request.** When the user asks where tokens went, or after a large piece of work if they want to know, run:

   `node <this skill's folder>/scripts/token-report.mjs` from the project folder. It takes `--days=7`, `--top=20`, `--json`, or a path to a transcript folder.

   Summarise it in plain words: the biggest runs, the cost split, what gets re-read most, and the two or three rules that would help most. The report reads Claude Code's own transcripts and changes nothing.

## The rules and their defaults

| # | Rule | Default |
| --- | --- | --- |
| 1 | Short runs with hand-offs | about 80 steps per helper run |
| 2 | Fresh, small agents for fixes | reopen only under about 200k tokens of conversation |
| 3 | Search, don't read whole; summaries, not dumps | read only the lines you need |
| 4 | Smaller screenshots | half size (720 × 450) while working |
| 5 | Lowest effort that keeps quality | one level up after a shortfall |
| 6 | Lean agent types | standing rules and only the needed tools in the type |
| 7 | Shared code instead of copies | |

Why each saves what it does, how to apply it, and how each keeps quality: [RULES.md](RULES.md). The user may change any default; use theirs.

**The main session counts too.** A coordinating session re-reads everything it has seen. Hand heavy reading to helpers that return conclusions, and start a new session for an unrelated task.
