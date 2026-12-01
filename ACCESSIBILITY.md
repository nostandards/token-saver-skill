# Accessibility

We want everyone to be able to read, use and contribute to Token Saver, including people who use screen readers, keyboard-only navigation, zoomed or high-contrast displays, or a plain terminal.

## What this project is

Token Saver is documentation (Markdown), two agent templates and a command-line report. It has no web app or graphical interface of its own, so accessibility here means how readable the docs are and how usable the report's output is.

## Our commitments

- **Docs:** written in plain language, with a clear heading structure, descriptive link text and alt text on every image. Nothing is explained only in an image.
- **Report output:** plain text with no colour codes, so meaning never depends on colour. The columns are lined up with spaces, and `--json` gives the same numbers in a form that screen readers and other tools handle more easily.
- **Contributing:** every step in [CONTRIBUTING.md](./CONTRIBUTING.md) can be done from a keyboard and a terminal.

## Supported environments

- The README and other docs as shown on GitHub, in current browsers.
- The report on Node 18 or later, in any terminal on Windows, macOS or Linux.

## Known limitations

- The banner at the top of the README has the project name and tagline inside the image. The alt text repeats them.
- The report's tables are space-aligned plain text, not real tables. Screen readers read them line by line, so the columns can be harder to follow. `--json` is the alternative.
- We haven't tested the docs or the report with every screen reader or terminal.

## Reporting a barrier

If something here is hard to read or use, please tell us. [Open an issue](https://github.com/nostandards/token-saver-skill/issues/new/choose) and put "Accessibility" in the title, or email **admin@nostandards.com.au**.

Tell us what you were trying to do, what got in the way, and what you use (your browser, terminal or assistive technology). We aim to reply within 7 days.
