import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';

import { probe } from './ffmpeg';
import { joinService } from './join-service';
import { joinStore } from './join-store';

const hasFfmpeg =
  spawnSync('ffmpeg', ['-version']).status === 0 &&
  spawnSync('ffprobe', ['-version']).status === 0;

describe('joinService', { skip: !hasFfmpeg && 'ffmpeg not installed' }, () => {
  let root: string;

  before(async () => {
    root = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'gtools-join-'));
  });

  after(async () => {
    await fs.promises.rm(root, { recursive: true, force: true });
  });

  function clip(name: string, seconds: number, size = '320x240') {
    const file = path.join(root, name);
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-f',
      'lavfi',
      '-i',
      `testsrc=size=${size}:rate=30:duration=${seconds}`,
      '-f',
      'lavfi',
      '-i',
      `sine=frequency=440:duration=${seconds}`,
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-shortest',
      file,
    ]);
    return file;
  }

  it('joins clips in order', async () => {
    const a = clip("it's a.mp4", 1);
    const b = clip('b.mp4', 2);
    const output = path.join(root, 'joined.mp4');

    await joinService.join([a, b, a], { output, force: false });

    const { duration } = await probe(output);
    assert.ok(Math.abs(duration - 4) < 0.2, `duration was ${duration}`);
    assert.equal(joinStore.getState().status, 'done');
    assert.deepEqual(
      fs.readdirSync(root).filter((file) => file.startsWith('.')),
      [],
    );
  });

  it('refuses to overwrite without --force', async () => {
    const a = clip('c.mp4', 1);
    const output = path.join(root, 'existing.mp4');
    fs.writeFileSync(output, 'keep me');

    await assert.rejects(
      joinService.join([a, a], { output, force: false }),
      /already exists/,
    );
    assert.equal(fs.readFileSync(output, 'utf8'), 'keep me');

    await joinService.join([a, a], { output, force: true });
    assert.notEqual(fs.readFileSync(output, 'utf8'), 'keep me');
  });

  it('rejects clips with different resolutions', async () => {
    const small = clip('small.mp4', 1);
    const large = clip('large.mp4', 1, '640x480');

    await assert.rejects(
      joinService.join([small, large], {
        output: path.join(root, 'mismatch.mp4'),
        force: false,
      }),
      /without re-encoding/,
    );
  });

  it('rejects writing over an input', async () => {
    const a = clip('d.mp4', 1);

    await assert.rejects(
      joinService.join([a, a], { output: a, force: true }),
      /must not be one of the inputs/,
    );
  });
});
