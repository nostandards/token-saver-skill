# Contributing

Thanks for helping make Token Saver better. This repo is small: a Claude Code plugin with one skill, its rules, two agent templates and a report script. Most contributions are wording fixes, new measurements, or improvements to the report.

## Before you start

- For anything bigger than a typo, open an issue first, so we can agree on the change before you spend time on it.
- Everyone taking part follows the [Code of Conduct](./CODE_OF_CONDUCT.md).
- To report a security problem, don't open an issue. Follow [SECURITY.md](./SECURITY.md).

## What lives where

| Path | What it is |
|---|---|
| `README.md` | The front page: setup, the problems the skill fixes, and the reference list |
| `plugins/token-saver/skills/token-saver/SKILL.md` | The skill itself: the steps Claude follows |
| `plugins/token-saver/skills/token-saver/RULES.md` | The rules and the reasoning behind each one |
| `plugins/token-saver/skills/token-saver/templates/` | `builder.md` and `fixer.md`, the agent templates people copy into their projects |
| `plugins/token-saver/skills/token-saver/scripts/token-report.mjs` | The token report (Node 18 or later, no packages) |
| `.claude-plugin/marketplace.json` and `plugins/token-saver/.claude-plugin/plugin.json` | The marketplace and plugin manifests |

## The one rule for changes to the skill

Every rule in this skill has to keep the same checks and the same result. A rule may make the work cheaper, never weaker. If a change drops a check, or makes the output worse in exchange for fewer tokens, we'll ask you to change it. Where you can, back a change with a measurement from a real project, the way the README does.

## Changing the report script

`token-report.mjs` reads Claude Code's own transcripts and prints where the tokens went. Please keep it that way:

- Node 18 or later, standard library only. No packages and no build step.
- Read-only. It must not write files, run other programs or use the network.
- Plain text output with no colour codes, so it reads the same in any terminal and with a screen reader. Keep `--json` working and in step with the tables.

To check a change, run it on a real project, in both forms:

```bash
node plugins/token-saver/skills/token-saver/scripts/token-report.mjs
node plugins/token-saver/skills/token-saver/scripts/token-report.mjs --json
```

## Writing style

The docs are written in plain language for people who haven't seen the project before: short sentences, concrete numbers, and no jargon without an explanation. Give every image alt text.

## Pull requests

1. Fork the repo and make a branch from `main`.
2. Keep each pull request to one change.
3. Fill in the pull request template.
4. If you changed a rule or the script, say how you checked it.

By contributing, you agree that your work is released under the [MIT License](./LICENSE), like the rest of the repo.
