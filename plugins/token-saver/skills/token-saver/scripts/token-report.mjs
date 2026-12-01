#!/usr/bin/env node
// Token report: where a Claude Code project's tokens went, read from Claude Code's own transcripts.
//
//   node token-report.mjs                      the project for the current folder (its sessions and their helper agents)
//   node token-report.mjs <path> ...           a project folder under ~/.claude/projects, a session .jsonl, or any folder of .jsonl files
//   options: --days=N   only transcripts changed in the last N days
//            --top=N    rows per table (default 12)
//            --json     the numbers as JSON instead of tables
//
// Node 18+, no packages. Reads only; writes nothing. Token counts come from the API usage Claude Code records; the
// sizes of individual tool results are estimates (text at about 3.6 characters a token, images from their pixel size).
// Cost is shown as shares, not money: each kind of token is weighted by its price relative to fresh input
// (re-read from cache 0.1, written to the 5-minute cache 1.25, to the 1-hour cache 2, output 5), the ratios Anthropic's
// price list uses for current models. The shares stay right when prices change.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';

const W = { read: 0.1, write5m: 1.25, write1h: 2, input: 1, output: 5 };
const args = process.argv.slice(2);
const flag = (k, d) => {
  const a = args.find((x) => x === `--${k}` || x.startsWith(`--${k}=`));
  if (!a) return d;
  return a.includes('=') ? a.split('=')[1] : true;
};
const TOP = Number(flag('top', 12));
const DAYS = flag('days', null) === null ? null : Number(flag('days'));
const JSON_OUT = !!flag('json', false);
const paths = args.filter((a) => !a.startsWith('--'));

const configDir = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
const projectDirFor = (dir) => path.join(configDir, 'projects', path.resolve(dir).replace(/[^A-Za-z0-9]/g, '-'));

// Every transcript to read: { file, kind: 'session'|'agent', session, name }.
function collect(p) {
  const out = [];
  if (!fs.existsSync(p)) return out;
  const st = fs.statSync(p);
  if (st.isFile()) {
    if (p.endsWith('.jsonl')) out.push(describe(p));
    return out;
  }
  for (const e of fs.readdirSync(p, { withFileTypes: true })) {
    const f = path.join(p, e.name);
    if (e.isFile() && e.name.endsWith('.jsonl')) out.push(describe(f));
    else if (e.isDirectory()) {
      const sub = path.join(f, 'subagents');
      if (fs.existsSync(sub)) for (const a of fs.readdirSync(sub)) if (a.endsWith('.jsonl')) out.push(describe(path.join(sub, a)));
    }
  }
  return out;
}
function describe(file) {
  const base = path.basename(file, '.jsonl');
  const inSub = path.basename(path.dirname(file)) === 'subagents';
  if (inSub) {
    let name = base;
    try {
      const m = JSON.parse(fs.readFileSync(file.replace(/\.jsonl$/, '.meta.json'), 'utf8'));
      name = [m.description, m.agentType && `(${m.agentType})`].filter(Boolean).join(' ') || base;
    } catch {}
    return { file, kind: 'agent', session: path.basename(path.dirname(path.dirname(file))), name };
  }
  let name = '';
  try {
    name = JSON.parse(fs.readFileSync(path.join(path.dirname(file), base, 'custom-title.json'), 'utf8')).customTitle || '';
  } catch {}
  return { file, kind: 'session', session: base, name };
}

// Rough token size of an image from its PNG or JPEG header (long edge capped at 1568 px, about w×h/750).
function imageTokens(b64) {
  try {
    const buf = Buffer.from(b64.slice(0, 90000), 'base64');
    let w = 0, h = 0;
    if (buf[0] === 0x89 && buf[1] === 0x50) [w, h] = [buf.readUInt32BE(16), buf.readUInt32BE(20)];
    else if (buf[0] === 0xff && buf[1] === 0xd8) {
      for (let i = 2; i < buf.length - 9; ) {
        if (buf[i] !== 0xff) { i++; continue; }
        const m = buf[i + 1];
        if (m >= 0xc0 && m <= 0xc3) { h = buf.readUInt16BE(i + 5); w = buf.readUInt16BE(i + 7); break; }
        i += 2 + buf.readUInt16BE(i + 2);
      }
    }
    if (w && h) {
      const s = Math.min(1, 1568 / Math.max(w, h));
      return Math.min(1600, Math.round((w * s * h * s) / 750));
    }
  } catch {}
  return 1600;
}
const textTokens = (s) => Math.round((s || '').length / 3.6);

function kindOf(tool) {
  if (tool === 'Read') return 'file reads';
  if (tool === 'Bash' || tool === 'PowerShell') return 'shell output';
  if (tool === 'Grep' || tool === 'Glob') return 'search results';
  if (/^(WebFetch|WebSearch)$/.test(tool)) return 'web pages';
  if (tool === 'Agent' || tool === 'Task') return 'helper agent reports';
  return 'other tool output';
}

async function read(t) {
  const usage = new Map(); // assistant message id -> usage, in order
  const tools = new Map(); // tool_use id -> { name, what }
  const items = []; // { step, seg, kind, tokens, tool, what }
  const stepSeg = []; // the segment each step belongs to (a compaction starts a new one)
  const segEnd = []; // the step count when each segment ended
  const done = new Set(); // tool results already counted (transcripts repeat some after a compaction)
  let seg = 0;
  let first = '';
  const rl = readline.createInterface({ input: fs.createReadStream(t.file), crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line) continue;
    let o;
    try { o = JSON.parse(line); } catch { continue; }
    if (o.type === 'system' && o.subtype === 'compact_boundary') {
      // Compaction: what came before is summarised away and stops being re-read.
      segEnd[seg] = usage.size;
      seg++;
      continue;
    }
    const m = o.message;
    if (!m) continue;
    if (m.role === 'assistant' && m.id) {
      if (m.usage && !usage.has(m.id)) {
        usage.set(m.id, m.usage);
        stepSeg.push(seg);
      }
      for (const b of Array.isArray(m.content) ? m.content : []) {
        if (b.type !== 'tool_use') continue;
        const i = b.input || {};
        tools.set(b.id, { name: String(b.name).split('__').pop(), what: String(i.file_path || i.command || i.pattern || i.url || i.query || i.description || '').replace(/\s+/g, ' ').slice(0, 90) });
      }
    } else if (m.role === 'user') {
      if (!first && typeof m.content === 'string') first = m.content.replace(/\s+/g, ' ').trim();
      for (const b of Array.isArray(m.content) ? m.content : []) {
        if (b.type === 'text' && !first) first = (b.text || '').replace(/\s+/g, ' ').trim();
        if (b.type !== 'tool_result' || done.has(b.tool_use_id)) continue;
        done.add(b.tool_use_id);
        const tool = tools.get(b.tool_use_id) || { name: '?', what: '' };
        const parts = Array.isArray(b.content) ? b.content : [{ type: 'text', text: String(b.content ?? '') }];
        let tok = 0, img = 0;
        for (const c of parts) {
          if (c.type === 'image') { img++; tok += imageTokens(c.source?.data || ''); }
          else tok += textTokens(c.text);
        }
        items.push({ step: usage.size, seg, kind: img ? 'screenshots and images' : kindOf(tool.name), tokens: tok, tool: tool.name, what: tool.what, images: img });
      }
    }
  }
  const steps = [...usage.values()];
  const n = steps.length;
  segEnd[seg] = n;
  const u = { read: 0, write5m: 0, write1h: 0, input: 0, output: 0, start: 0, peak: 0 };
  steps.forEach((x, i) => {
    const cw = x.cache_creation_input_tokens || 0;
    const w1 = x.cache_creation?.ephemeral_1h_input_tokens || 0;
    u.read += x.cache_read_input_tokens || 0;
    u.write1h += w1;
    u.write5m += cw - w1;
    u.input += x.input_tokens || 0;
    u.output += x.output_tokens || 0;
    const ctx = (x.input_tokens || 0) + cw + (x.cache_read_input_tokens || 0);
    if (i === 0) u.start = ctx;
    u.peak = Math.max(u.peak, ctx);
  });
  u.cost = u.read * W.read + u.write5m * W.write5m + u.write1h * W.write1h + u.input * W.input + u.output * W.output;
  // Re-read load: each tool result and each step's own output is carried by every later step, until a compaction.
  const carried = items.map((it) => {
    const later = Math.max(0, segEnd[it.seg] - it.step);
    return { ...it, laterSteps: later, carry: it.tokens * later };
  });
  const ownCarry = steps.reduce((a, x, i) => a + (x.output_tokens || 0) * Math.max(0, segEnd[stepSeg[i]] - i - 1), 0);
  const compactions = seg;
  const ownSize = u.output;
  return { ...t, name: t.name || first.slice(0, 60) || t.session, steps: n, u, carried, ownCarry, ownSize, compactions };
}

const sources = paths.length ? paths : [projectDirFor(process.cwd())];
let list = sources.flatMap((p) => collect(path.resolve(p)));
if (!list.length) {
  console.error(`No Claude Code transcripts found in ${sources.join(', ')}.\nRun it from a project folder you have used Claude Code in, or pass a folder under ${path.join(configDir, 'projects')}.`);
  process.exit(1);
}
if (DAYS !== null) list = list.filter((t) => Date.now() - fs.statSync(t.file).mtimeMs < DAYS * 86400000);
const runs = (await Promise.all(list.map(read))).filter((r) => r.steps > 0);

const total = { read: 0, write5m: 0, write1h: 0, input: 0, output: 0, cost: 0 };
for (const r of runs) for (const k of Object.keys(total)) total[k] += r.u[k];
const byKind = new Map();
const add = (k, carry, size, count, images = 0) => {
  const e = byKind.get(k) || { carry: 0, size: 0, count: 0, images: 0 };
  e.carry += carry; e.size += size; e.count += count; e.images += images;
  byKind.set(k, e);
};
for (const r of runs) {
  add("Claude's own output (reasoning, code)", r.ownCarry, r.ownSize, r.steps);
  for (const it of r.carried) add(it.kind, it.carry, it.tokens, 1, it.images);
}
const carryTotal = [...byKind.values()].reduce((a, e) => a + e.carry, 0) || 1;
const biggest = runs.flatMap((r) => r.carried.map((it) => ({ ...it, run: r.name }))).sort((a, b) => b.carry - a.carry).slice(0, TOP);

// Suggestions, tied to the skill's rules (RULES.md).
const tips = [];
const long = runs.filter((r) => r.kind === 'agent' && r.steps > 80);
if (long.length) tips.push(`${long.length} helper run(s) went past 80 steps (longest ${Math.max(...long.map((r) => r.steps))}). Split the work into phases and hand off to a fresh agent with a short note (rule 1).`);
const big = runs.filter((r) => r.u.peak > 200000);
if (big.length) tips.push(`${big.length} run(s) reached a context over 200k tokens (largest ${fmt(Math.max(...big.map((r) => r.u.peak)))}). Don't reopen these for small fixes: send a fresh, small agent with the exact change (rule 2).`);
const share = (k) => (byKind.get(k)?.carry || 0) / carryTotal;
if (share('file reads') > 0.15) tips.push(`File reads are ${pct(share('file reads'))} of what gets re-read. Search for the lines you need instead of reading whole files, and share code instead of reading other copies of it (rules 3 and 7).`);
if (share('screenshots and images') > 0.08) tips.push(`Screenshots are ${pct(share('screenshots and images'))} of what gets re-read (${byKind.get('screenshots and images').images} images). Take half-size shots or crops while working; full size only for the final look (rule 4).`);
if (share('shell output') > 0.12) tips.push(`Shell output is ${pct(share('shell output'))} of what gets re-read. Have commands print summaries (counts, pass/fail, the first error) rather than whole files or logs (rule 3).`);
const agents = runs.filter((r) => r.kind === 'agent');
const avgStart = agents.length ? agents.reduce((a, r) => a + r.u.start, 0) / agents.length : 0;
if (avgStart > 40000) tips.push(`Helper agents start about ${fmt(avgStart)} tokens in before doing anything. Give each agent type only the tools it needs and keep standing rules short (rule 6).`);
if (share("Claude's own output (reasoning, code)") > 0.3) tips.push(`Claude's own reasoning and code are ${pct(share("Claude's own output (reasoning, code)"))} of what gets re-read: long runs carry everything they wrote. Shorter runs and the lowest effort that keeps quality help most here (rules 1 and 5).`);

function fmt(x) {
  if (x >= 1e9) return (x / 1e9).toFixed(2) + 'B';
  if (x >= 1e6) return (x / 1e6).toFixed(1) + 'M';
  if (x >= 1e3) return Math.round(x / 1e3) + 'k';
  return String(Math.round(x));
}
function pct(x) {
  return (x * 100 < 1 && x > 0 ? '<1' : Math.round(x * 100)) + '%';
}

if (JSON_OUT) {
  console.log(JSON.stringify({ sources, weights: W, total, runs: runs.map((r) => ({ kind: r.kind, session: r.session, name: r.name, steps: r.steps, ...r.u })), reread: Object.fromEntries(byKind), biggest: biggest.map(({ run, tool, what, tokens, laterSteps, carry }) => ({ run, tool, what, tokens, laterSteps, carry })), tips }, null, 2));
  process.exit(0);
}

const sessions = runs.filter((r) => r.kind === 'session').length;
console.log(`\nToken report: ${sources.map((s) => path.basename(s)).join(', ')}  (${sessions} session(s), ${runs.length - sessions} helper agent run(s))\n`);
console.log('Biggest runs, by share of cost');
console.log('  kind      steps   start    peak   re-read   written   output   share   name');
for (const r of [...runs].sort((a, b) => b.u.cost - a.u.cost).slice(0, TOP)) {
  console.log(`  ${r.kind.padEnd(8)} ${String(r.steps).padStart(6)} ${fmt(r.u.start).padStart(7)} ${fmt(r.u.peak).padStart(7)} ${fmt(r.u.read).padStart(9)} ${fmt(r.u.write5m + r.u.write1h).padStart(9)} ${fmt(r.u.output).padStart(8)} ${pct(r.u.cost / total.cost).padStart(7)}   ${r.name.slice(0, 48)}${r.compactions ? ` (compacted ${r.compactions}x)` : ''}`);
}
console.log(`\nAll runs: re-read ${fmt(total.read)}, written to cache ${fmt(total.write5m + total.write1h)}, fresh input ${fmt(total.input)}, output ${fmt(total.output)} tokens`);
const parts = [['re-reading context', total.read * W.read], ['writing it to the cache', total.write5m * W.write5m + total.write1h * W.write1h], ['fresh input', total.input * W.input], ['output', total.output * W.output]];
console.log('Cost split: ' + parts.map(([k, v]) => `${k} ${pct(v / total.cost)}`).join(', '));

console.log('\nWhat gets re-read (its size × the later steps that re-read it)');
for (const [k, e] of [...byKind.entries()].sort((a, b) => b[1].carry - a[1].carry)) {
  if (!e.carry) continue;
  console.log(`  ${k.padEnd(38)} ${pct(e.carry / carryTotal).padStart(5)}   ${String(e.count).padStart(6)} item(s), ${fmt(e.size)} tokens when first read${e.images ? `, ${e.images} image(s)` : ''}`);
}
console.log('\nBiggest single items');
for (const b of biggest) console.log(`  ${fmt(b.carry).padStart(7)}  ${b.tool.padEnd(10).slice(0, 10)} ${fmt(b.tokens).padStart(5)} tokens, re-read by ${b.laterSteps} later steps   ${(b.what || '').length > 60 ? '…' + b.what.slice(-59) : b.what || ''}  [${b.run.slice(0, 30)}]`);
console.log('\nSuggestions');
if (!tips.length) console.log('  Nothing stands out: runs are short and nothing large is being carried.');
for (const t of tips) console.log(`  - ${t}`);
console.log('');
