# Token Saver Skill

A Claude Code skill that keeps token use down on long or agent-heavy work, without lowering quality, plus a report of where a project's tokens went.

## Why

On long work, Claude Code spends most of its tokens **re-reading**, not writing. Every step re-reads the whole conversation so far. A file read, a screenshot or a page of reasoning costs its size again on every later step.

We measured this on a real build: 10 3D designs, built by 25 helper agents in Claude Code.

- **3,411 steps**, with conversations reaching 460k to 930k tokens.
- **1.55 billion tokens re-read** from the cache, against 7.7 million tokens of new output.
- **Cost split:** re-reading context 63%, writing it to the cache 21%, new output 16%.
- **What got re-read:**

  | Share | What |
  | --- | --- |
  | 38% | the agents' own reasoning and code |
  | 19% | an 85k-token start on every step (instructions and tool definitions) |
  | 12% | reading earlier work in full as reference |
  | 10% | shell output |
  | 9% | 1,472 screenshots |
  | 5% | rules files |
  | 7% | everything else |
- **One small fix to a single drawing cost about 30 million tokens.** It reopened a helper whose conversation was already 650k tokens long, instead of starting a fresh one.

The cost of anything in a conversation is its size × the steps that carry it. The seven rules below shrink one or the other, and keep every check.

## The rules

| # | Rule | Default |
| --- | --- | --- |
| 1 | **Short runs with hand-offs:** split work into phases, each helper ending with a half-page note for the next | about 80 steps per run |
| 2 | **Fresh, small agents for fixes**, instead of reopening a long run | reopen only under about 200k tokens |
| 3 | **Search, don't read whole files**; commands print summaries, not dumps | read only the lines you need |
| 4 | **Smaller screenshots** while working; full size for the final look | half size (720 × 450) |
| 5 | **The lowest effort that keeps quality**; a shortfall goes to a fresh agent one level up | |
| 6 | **Lean agent types:** standing rules and only the needed tools live in the type | a dedicated type started at 9k tokens, a general one at 86k |
| 7 | **Shared code instead of copies**, so agents stop reading and re-writing each other's code | |

Each rule, why it saves what it does, and how it keeps quality: [RULES.md](plugins/token-saver/skills/token-saver/RULES.md).

## Install

As a plugin:

```
claude plugin marketplace add nostandards/token-saver-skill
claude plugin install token-saver@token-saver-skill
```

Or copy `plugins/token-saver/skills/token-saver/` into `~/.claude/skills/` (every project) or `<project>/.claude/skills/` (one project).

Restart Claude Code.

## Use

- **It starts by itself** when Claude plans work that will run many steps or hand work to helper agents, or when you ask to cut tokens, cost or usage.
- **Start it by name** with `/token-saver`. Installed as a plugin, it appears as `token-saver:token-saver`.
- **The agent templates:** copy `templates/builder.md` and `templates/fixer.md` into your project's `.claude/agents/` and fill in your project's rules. They carry the standing rules (step cap, hand-off note, screenshot size, read only what you need) so each brief can be short.
- **Ask "where did my tokens go?"** and Claude runs the report.

## The report

`scripts/token-report.mjs` reads Claude Code's own transcripts for a project (every session and every helper agent) and shows where the tokens went. It needs Node.js 18 or newer and no packages, it only reads, and it shows cost as **shares**, not money, so it stays right when prices change.

```
node scripts/token-report.mjs                 the project for the current folder
node scripts/token-report.mjs --days=7        only the last week
node scripts/token-report.mjs <folder>        any folder of transcripts (~/.claude/projects/...)
node scripts/token-report.mjs --json          the numbers as JSON
```

A real report from the build above, with the names replaced:

```
Token report: (16 session(s), 172 helper agent run(s))

Biggest runs, by share of cost
  kind      steps   start    peak   re-read   written   output   share   name
  session    2781    109k    965k     1.25B     15.1M     2.9M     13%   Main session (compacted 11x)
  session     670    107k    965k    333.8M      5.6M     565k      4%   Coordinating a 5-design batch (compacted 2x)
  agent       274     86k    890k    149.9M      3.2M     438k      2%   Model build, design 7 (general-purpose)
  agent       232     86k    892k    119.4M      4.1M     418k      1%   Model build, design 8 (general-purpose)

All runs: re-read 8.42B, written to cache 176.6M, fresh input 44k, output 45.7M tokens
Cost split: re-reading context 64%, writing it to the cache 19%, fresh input <1%, output 17%

What gets re-read (its size × the later steps that re-read it)
  Claude's own output (reasoning, code)    63%    22026 item(s), 45.7M tokens when first read
  file reads                               15%     2561 item(s), 7.8M tokens when first read
  shell output                             12%    11929 item(s), 6.5M tokens when first read
  screenshots and images                    8%     5238 item(s), 6.7M tokens when first read, 5342 image(s)

Suggestions
  - 107 helper run(s) went past 80 steps (longest 274). Split the work into phases and hand off ... (rule 1).
  - Helper agents start about 74k tokens in before doing anything. Give each agent type only the tools ... (rule 6).
```

How it counts:
- **Token totals** come from the usage Claude Code records for every step.
- **Sizes of single tool results** are estimates: text at about 3.6 characters a token, images from their pixel size.
- **Compaction:** anything before a compaction stops counting as re-read after it.
- **Cost shares** weigh each kind of token by its price relative to fresh input: re-read 0.1, cache write 1.25 (5-minute) or 2 (1-hour), output 5.

## Licence

MIT. See [LICENSE](LICENSE).

Made by [No Standards](https://www.nostandards.com.au).
