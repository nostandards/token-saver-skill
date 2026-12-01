# Security policy

## What this repo contains

Token Saver is a Claude Code plugin made of Markdown files (a skill, its rules and two agent templates) and one Node script, `token-report.mjs`. The script reads Claude Code's local transcript files and prints a report. It doesn't use the network, run other programs or write files.

Because the skill is instructions that Claude follows, a security problem here can also be wording that leads Claude to do something unsafe, such as skipping a check or running a command the user didn't expect.

## Supported versions

Only the latest release gets fixes. The current version is 1.0.x.

## Reporting a vulnerability

Please don't open a public issue for a security problem.

Email **admin@nostandards.com.au** with the subject "Security: token-saver-skill" and include:

- what you found and where (the file, line or rule)
- how to reproduce it, or the wording that causes it
- what you think the impact is

We aim to reply within 7 days and to tell you when it's fixed. If you'd like to be credited, say so in your report.

If you're not sure whether something counts, send it anyway.
