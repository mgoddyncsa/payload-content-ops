#!/usr/bin/env node
// CSA fork: proves a packed build of this branch equals the published
// payload-sync-ai-translations@1.31.0, except the files named with --allow.
//
//   node scripts/csa-compare-with-npm.mjs <our.tgz>
//   node scripts/csa-compare-with-npm.mjs <our.tgz> --allow utils/localizedFields.js --allow utils/localizedFields.js.map
//
// --allow-dependency <name>=<version>: package.json may differ from npm's in
// exactly this one dependency, and must hold exactly this version.
//
// Exit 0: every file matches except exactly the allowed ones (each allowed
// file MUST differ, so a stale allow-list fails too). Exit 1 otherwise.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'

const UPSTREAM = 'payload-sync-ai-translations@1.31.0'
// The integrity pnpm recorded for the published tarball (site lockfile, 2026-12-08).
const UPSTREAM_INTEGRITY =
  'sha512-MeIe9dKV2uh1cDShvwqH1VgdppmW7r8pueh5tXTngNJYnQDHrHzZmMd360WskiyUmvMocVeHs9aKmBy3FWc/9A=='

const args = process.argv.slice(2)
const ours = args[0]
if (!ours || ours.startsWith('--')) {
  console.error('usage: csa-compare-with-npm.mjs <our.tgz> [--allow <path>]...')
  process.exit(1)
}
const allowed = new Set()
const allowedDependencies = new Map()
for (let i = 1; i < args.length; i += 1) {
  if (args[i] === '--allow' && args[i + 1]) {
    allowed.add(args[i + 1])
    i += 1
  } else if (args[i] === '--allow-dependency' && /^.+=.+$/.test(args[i + 1] ?? '')) {
    const split = args[i + 1].lastIndexOf('=')
    allowedDependencies.set(args[i + 1].slice(0, split), args[i + 1].slice(split + 1))
    i += 1
  } else {
    console.error(`unknown argument: ${args[i]}`)
    process.exit(1)
  }
}

const work = mkdtempSync(join(tmpdir(), 'csa-compare-'))

const packed = execFileSync('npm', ['pack', UPSTREAM, '--pack-destination', work, '--silent'], {
  encoding: 'utf8',
})
  .trim()
  .split('\n')
  .pop()
const upstreamTgz = join(work, packed)
const integrity = `sha512-${createHash('sha512').update(readFileSync(upstreamTgz)).digest('base64')}`
if (integrity !== UPSTREAM_INTEGRITY) {
  console.error(`npm returned a different ${UPSTREAM} than the one the site pinned:\n  ${integrity}`)
  process.exit(1)
}

const extract = (tgz, name) => {
  const dir = join(work, name)
  mkdirSync(dir)
  execFileSync('tar', ['-xzf', resolve(tgz), '-C', dir])
  return join(dir, 'package') // npm tarballs keep everything under package/
}

const walk = (root, dir = root, out = new Map()) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      walk(root, full, out)
    } else {
      out.set(relative(root, full).split('\\').join('/'), full)
    }
  }
  return out
}

const sortKeys = (value) =>
  Array.isArray(value)
    ? value.map(sortKeys)
    : value && typeof value === 'object'
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map((key) => [key, sortKeys(value[key])]),
        )
      : value

const same = (rel, a, b) => {
  if (rel === 'package.json') {
    // Field-for-field equality; key order and whitespace do not matter.
    const upstream = JSON.parse(readFileSync(a, 'utf8'))
    const ours = JSON.parse(readFileSync(b, 'utf8'))
    for (const [name, version] of allowedDependencies) {
      // A stale allowance fails, like a stale --allow.
      if (!upstream.dependencies?.[name] || upstream.dependencies[name] === version) return false
      upstream.dependencies[name] = version
    }
    return JSON.stringify(sortKeys(upstream)) === JSON.stringify(sortKeys(ours))
  }
  return readFileSync(a).equals(readFileSync(b))
}

const up = walk(extract(upstreamTgz, 'upstream'))
const mine = walk(extract(ours, 'ours'))

const onlyUpstream = [...up.keys()].filter((rel) => !mine.has(rel)).sort()
const onlyOurs = [...mine.keys()].filter((rel) => !up.has(rel)).sort()
const differing = [...up.keys()].filter((rel) => mine.has(rel) && !same(rel, up.get(rel), mine.get(rel))).sort()

const unexpected = differing.filter((rel) => !allowed.has(rel))
const staleAllow = [...allowed].filter((rel) => !differing.includes(rel)).sort()

console.log(`upstream files: ${up.size}   our files: ${mine.size}`)
console.log(`differing: ${differing.length ? differing.join(', ') : 'none'}`)
if (onlyUpstream.length) console.log(`MISSING from ours: ${onlyUpstream.join(', ')}`)
if (onlyOurs.length) console.log(`EXTRA in ours: ${onlyOurs.join(', ')}`)
if (unexpected.length) console.log(`UNEXPECTED differences: ${unexpected.join(', ')}`)
if (staleAllow.length) console.log(`ALLOWED but identical (remove from --allow): ${staleAllow.join(', ')}`)

const ok = !onlyUpstream.length && !onlyOurs.length && !unexpected.length && !staleAllow.length
console.log(ok ? 'OK: build matches npm 1.31.0 outside the allowed files' : 'FAIL')
process.exit(ok ? 0 : 1)
