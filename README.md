<p>
  <a href="https://www.nostandards.com.au">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.png">
      <source media="(prefers-color-scheme: light)" srcset="assets/banner-light.png">
      <img alt="Token Saver: same quality, fewer tokens" src="assets/banner-light.png" width="520">
    </picture>
  </a>
</p>

# Token Saver Skill

The agent skill we use to keep Claude Code's token use down on big builds, without lowering the quality.

Long Claude Code runs don't spend most of their tokens writing. They spend them re-reading. Every step re-reads the whole conversation so far, so a file read, a screenshot or a page of reasoning costs its size again on every step after it. On one of our builds, the helper agents re-read 1.55 billion tokens to write 7.7 million.

This skill is seven small rules and a report. The rules change how Claude plans and hands out work. The report shows where your own project's tokens went. Every rule keeps the same checks, so the work comes out the same. Use it as it is, or change the defaults to suit your project.

We're No Standards. We build custom software, automation and integrations, and the 3D designs on our site are built with Claude Code using the method in this skill. If you want something built:

[See what we build](https://www.nostandards.com.au)

## Installation (30-second setup)

### 1. Get the skill

<details>
<summary><strong>Claude Code</strong> (plugin)</summary>

```bash
claude plugin marketplace add nostandards/token-saver-skill
claude plugin install token-saver@token-saver-skill
```

Restart Claude Code. To update later: `claude plugin marketplace update token-saver-skill`, then `claude plugin update token-saver@token-saver-skill`.

</details>

<details>
<summary><strong>Claude Code</strong> (copy the folder)</summary>

Copy [`plugins/token-saver/skills/token-saver/`](./plugins/token-saver/skills/token-saver) into:

- `~/.claude/skills/` to use it in every project, or
- `<your project>/.claude/skills/` for one project.

Restart Claude Code. To update, copy the folder again.

</details>

### 2. Add the two agents (optional)

Copy [`agents/builder.md`](./plugins/token-saver/skills/token-saver/agents/builder.md) and [`agents/fixer.md`](./plugins/token-saver/skills/token-saver/agents/fixer.md) into your project's `.claude/agents/`. They work as they are. They hold the standing rules once, so every brief Claude writes can be short. To tighten them, add your project's own rules, such as its test command or the files that belong to the main session.

### 3. That's it.

The skill starts by itself when Claude plans work that will run many steps or hand work to helper agents, or when you ask to cut tokens, cost or usage. You can also start it with `/token-saver` (installed as a plugin, its full name is `/token-saver:token-saver`). Ask "where did my tokens go?" to get the report.

## Why This Skill Exists

We measured a real build: 10 3D designs, built by 25 helper agents in Claude Code. It took 3,411 steps, and the conversations reached 460k to 930k tokens. Re-reading was 63% of the cost, writing context to the cache 21%, and new output only 16%.

The cost of anything in a conversation is its size × the steps that carry it. Each problem below made one of those numbers too big.

### #1: Long Runs Re-Read Everything

> "1.55 billion tokens re-read. 7.7 million written."
>
> Our 10-design 3D build

**The Problem**: nothing leaves a conversation while it runs. Doubling a run's length roughly quadruples what it re-reads. One 274-step run reached 890k tokens and re-read 150 million, more than three other runs together.

**The Fix**: split the work into phases that one agent can finish in about 80 steps. Each phase ends with a half-page hand-off note, and the next phase starts fresh from the files and that note. This is [rule 1](./plugins/token-saver/skills/token-saver/RULES.md#1-short-runs-with-hand-offs).

### #2: One Small Fix, 30 Million Tokens

> "44 steps to fix one drawing re-read about 30 million tokens."
>
> The same build

**The Problem**: the fix reopened a helper whose conversation was already 650k tokens long. Every step of the fix re-read the whole of it.

**The Fix**: send every fix to a fresh, small agent with the exact change, the files and the check that proves it. Only reopen an earlier agent while its conversation is under about 200k tokens. This is [rule 2](./plugins/token-saver/skills/token-saver/RULES.md#2-fresh-small-agents-for-fixes), and the [`fixer`](./plugins/token-saver/skills/token-saver/agents/fixer.md) agent is built for it.

### #3: Reading Everything, Just In Case

> "Reading earlier work in full: 12% of everything re-read. Shell output: another 10%."
>
> The same build

**The Problem**: agents read whole files of earlier work to copy a technique, and commands printed whole files and logs. All of it stayed in the conversation for the rest of the run.

**The Fix**: search for the lines you need and read only those, and have commands print summaries ([rule 3](./plugins/token-saver/skills/token-saver/RULES.md#3-search-dont-read-whole-summaries-not-dumps)). When pieces of work keep copying each other's code, make it shared code once ([rule 7](./plugins/token-saver/skills/token-saver/RULES.md#7-shared-code-instead-of-copies)).

### #4: Screenshots That Never Leave

> "1,472 screenshots. 9% of everything re-read."
>
> The same build

**The Problem**: a full-size screenshot is about 1.7k tokens, and it is carried by every later step. In the session coordinating the agents, images were about a quarter of everything it re-read.

**The Fix**: take half-size shots or crops while working, and full size only for the final look. Let text checks decide anything that isn't visual. This is [rule 4](./plugins/token-saver/skills/token-saver/RULES.md#4-smaller-screenshots).

### #5: Heavy Before It Even Starts

> "A general-purpose helper started 86k tokens in. A lean agent type started at 9k."
>
> Our own report, after the fix

**The Problem**: every step starts by re-reading the instructions and every tool definition, whether the agent uses those tools or not. Rules repeated in every brief are paid on every step too.

**The Fix**: give each agent type only the tools it needs, and put the standing rules in the type instead of every brief. This is [rule 6](./plugins/token-saver/skills/token-saver/RULES.md#6-lean-agent-types), and both agents are set up this way.

### #6: Thinking Hard About Easy Things

> "The agents' own reasoning and code: 38% of everything re-read."
>
> The same build

**The Problem**: an agent's own reasoning is the biggest thing it carries. Routine steps like wiring, renaming and running checks were done at the same effort as the hard design work.

**The Fix**: run each step at the lowest effort that keeps the quality, on the same model. If the work falls short, the redo goes to a fresh agent one effort level higher. This is [rule 5](./plugins/token-saver/skills/token-saver/RULES.md#5-lowest-effort-that-keeps-quality).

### Summary

None of these rules skip a check. They make conversations smaller and shorter, so less gets re-read. Run the report before and after, and see the difference on your own project.

## The Report

[`token-report.mjs`](./plugins/token-saver/skills/token-saver/scripts/token-report.mjs) reads Claude Code's own transcripts for a project, every session and every helper agent, and shows where the tokens went. It needs Node.js 18 or newer and no packages. It only reads. It shows cost as shares, not money, so it stays right when prices change.

```bash
node token-report.mjs                 # the project for the current folder
node token-report.mjs --days=7        # only the last week
node token-report.mjs <folder>        # any folder of transcripts under ~/.claude/projects
node token-report.mjs --json          # the numbers as JSON
```

<details>
<summary>A real report from our build, with the names replaced</summary>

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

</details>

How it counts:

- **Token totals** come from the usage Claude Code records for every step.
- **The size of each tool result** is an estimate: text at about 3.6 characters a token, images from their pixel size.
- **After a compaction**, anything before it stops counting as re-read.
- **Cost shares** weigh each kind of token by its price relative to fresh input: re-read 0.1, cache write 1.25 (5-minute) or 2 (1-hour), output 5.

## Reference

**The skill** (Claude reaches for it by itself, or you start it with `/token-saver`)

- **[token-saver](./plugins/token-saver/skills/token-saver/SKILL.md)**: plan long work in phases, brief helpers short, work lean, fix with fresh agents, share code, and measure on request.

**The guide**

- **[RULES.md](./plugins/token-saver/skills/token-saver/RULES.md)**: the seven rules, each with its default, the numbers behind it, how to apply it, and how it keeps quality.

**The agents** (copy into `.claude/agents/`)

- **[builder](./plugins/token-saver/skills/token-saver/agents/builder.md)**: builds one phase from a short brief, stops at about 80 steps and writes a hand-off note.
- **[fixer](./plugins/token-saver/skills/token-saver/agents/fixer.md)**: makes one targeted fix after review and re-runs the check that covers it.

**The script**

- **[token-report.mjs](./plugins/token-saver/skills/token-saver/scripts/token-report.mjs)**: where a project's tokens went, by run, by kind and by single item, with suggestions tied to the rules.

## Licence

MIT. See [LICENSE](./LICENSE).

Made by [No Standards](https://www.nostandards.com.au).
