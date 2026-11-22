#!/usr/bin/env node
// Attendify data migration (T-045). DRY RUN by default: reads Firestore, writes a JSON
// report, changes nothing. Pass --apply to execute the planned writes.
//
//   GOOGLE_APPLICATION_CREDENTIALS=/path/sa.json node scripts/migrations/run.mjs --project attendify-3
//   ... --apply                 execute the plan (review the dry-run report first)
//   ... --fix-utc-dates         also re-key records written with UTC dates (otherwise report-only)
//   ... --tz Asia/Kolkata       timezone the school operates in (default Asia/Kolkata)
//   ... --out <dir>             report directory (default scripts/migrations/out)
//
// Against the emulator, set FIRESTORE_EMULATOR_HOST (firebase emulators:exec does this).

import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deleteApp, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { buildMigrationPlan } from './plan.mjs';

const COLLECTIONS = ['classes', 'teachers', 'students', 'attendance', 'admins'];
const BATCH_LIMIT = 500;
const HERE = fileURLToPath(new URL('.', import.meta.url));

export function parseArgs(argv) {
  const args = { apply: false, fixUtcDates: false, timeZone: 'Asia/Kolkata', out: join(HERE, 'out'), project: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--apply') args.apply = true;
    else if (a === '--fix-utc-dates') args.fixUtcDates = true;
    else if (a === '--project') args.project = argv[++i];
    else if (a === '--tz') args.timeZone = argv[++i];
    else if (a === '--out') args.out = resolve(argv[++i]);
    else throw new Error(`Unknown argument: ${a}`);
  }
  if (!args.project) throw new Error('--project <firebase-project-id> is required (no default, to avoid touching the wrong project)');
  return args;
}

const toIso = (ts) => (ts && typeof ts.toDate === 'function' ? ts.toDate().toISOString() : undefined);

async function readSnapshot(db) {
  const entries = await Promise.all(
    COLLECTIONS.map(async (name) => {
      const snap = await db.collection(name).get();
      return [name, snap.docs.map((d) => ({ id: d.id, data: d.data(), createTime: toIso(d.createTime), updateTime: toIso(d.updateTime) }))];
    })
  );
  return Object.fromEntries(entries);
}

async function applyOperations(db, operations) {
  let written = 0;
  for (let i = 0; i < operations.length; i += BATCH_LIMIT) {
    const batch = db.batch();
    for (const op of operations.slice(i, i + BATCH_LIMIT)) {
      const ref = db.collection(op.collection).doc(op.id);
      if (op.op === 'delete') {
        batch.delete(ref);
      } else {
        const update = { ...(op.set ?? {}) };
        for (const field of op.deleteFields ?? []) update[field] = FieldValue.delete();
        batch.update(ref, update);
      }
    }
    await batch.commit();
    written += Math.min(BATCH_LIMIT, operations.length - i);
  }
  return written;
}

export async function main(argv = process.argv.slice(2), log = console.log) {
  const args = parseArgs(argv);
  const emulator = process.env.FIRESTORE_EMULATOR_HOST;
  log(`Project: ${args.project}${emulator ? ` (emulator ${emulator})` : ''} | mode: ${args.apply ? 'APPLY' : 'dry run'}`);

  const app = initializeApp({ projectId: args.project }, `attendify-migration-${Date.now()}`);
  try {
    const db = getFirestore(app);
    const snapshot = await readSnapshot(db);
    const plan = buildMigrationPlan(snapshot, { timeZone: args.timeZone, fixUtcDates: args.fixUtcDates });

    mkdirSync(args.out, { recursive: true });
    const reportPath = join(args.out, `report-${args.project}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
    writeFileSync(reportPath, JSON.stringify({ project: args.project, mode: args.apply ? 'apply' : 'dry-run', options: args, ...plan }, null, 2));

    log('Summary:', plan.summary);
    log(`Report: ${reportPath}`);
    if (plan.conflicts.length) log(`${plan.conflicts.length} conflict(s) need manual resolution; see "conflicts" in the report.`);

    let written = 0;
    if (args.apply) {
      written = await applyOperations(db, plan.operations);
      log(`Applied ${written} write(s).`);
    } else {
      log('Dry run: nothing was written. Re-run with --apply after reviewing the report.');
    }
    return { plan, reportPath, written };
  } finally {
    await deleteApp(app);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message ?? err);
    process.exit(1);
  });
}
