import { ChildProcess } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

import { buildConcatList, describeStreams } from './concat';
import { probe, runFfmpeg } from './ffmpeg';
import { joinStoreActions } from './join-store';

export type JoinOptions = {
  output: string;
  force: boolean;
};

async function assertFile(file: string) {
  const stats = await fs.promises.stat(file).catch(() => null);

  if (!stats) throw new Error(`${file} does not exist`);
  if (!stats.isFile()) throw new Error(`${file} is not a file`);
}

class JoinService {
  public async join(inputs: string[], { output, force }: JoinOptions) {
    for (const input of inputs) await assertFile(input);

    const resolvedOutput = path.resolve(output);

    if (inputs.some((input) => path.resolve(input) === resolvedOutput)) {
      throw new Error('output must not be one of the inputs');
    }

    if (!force && fs.existsSync(resolvedOutput)) {
      throw new Error(`${output} already exists (use --force to overwrite)`);
    }

    joinStoreActions.start(output);

    const probes = await Promise.all(
      inputs.map((input) =>
        probe(input).catch((error: Error) => {
          throw new Error(`could not read ${input}: ${error.message}`);
        }),
      ),
    );

    // Stream copy only works when every file shares the same codecs and
    // dimensions; otherwise ffmpeg tends to "succeed" with a broken result.
    const expected = describeStreams(probes[0].streams);

    if (!expected) throw new Error(`${inputs[0]} has no audio or video`);

    probes.forEach(({ streams }, index) => {
      const actual = describeStreams(streams);

      if (actual !== expected) {
        throw new Error(
          [
            `${inputs[index]} doesn't match ${inputs[0]}, so they can't be joined without re-encoding`,
            `  ${inputs[0]}: ${expected}`,
            `  ${inputs[index]}: ${actual || 'no audio or video'}`,
          ].join('\n'),
        );
      }
    });

    joinStoreActions.startJoining(
      inputs.map((input, index) => ({
        label: input,
        duration: probes[index].duration,
      })),
    );

    const tempDir = await fs.promises.mkdtemp(
      path.join(os.tmpdir(), 'gtools-join-'),
    );
    const listFile = path.join(tempDir, 'list.txt');

    // ffmpeg writes beside the destination and the result is renamed into
    // place, so a failed or interrupted run never touches an existing file.
    // The extension is kept last because ffmpeg picks the format from it.
    const { dir, name, ext } = path.parse(resolvedOutput);
    const partial = path.join(dir, `.${name}.gtools-${process.pid}${ext}`);

    let child: ChildProcess | undefined;
    const interrupt = () => child?.kill('SIGINT');
    process.on('SIGINT', interrupt);

    try {
      await fs.promises.writeFile(listFile, buildConcatList(inputs));

      await runFfmpeg(
        [
          '-f',
          'concat',
          '-safe',
          '0',
          '-i',
          listFile,
          '-c',
          'copy',
          '-y',
          partial,
        ],
        joinStoreActions.setProgress,
        (spawned) => (child = spawned),
      );

      if (!force && fs.existsSync(resolvedOutput)) {
        throw new Error(`${output} appeared while joining; left it untouched`);
      }

      await fs.promises.rename(partial, resolvedOutput);
    } catch (error) {
      await fs.promises.rm(partial, { force: true });
      throw error;
    } finally {
      process.off('SIGINT', interrupt);
      await fs.promises.rm(tempDir, { recursive: true, force: true });
    }

    joinStoreActions.finish((await fs.promises.stat(resolvedOutput)).size);
  }
}

export const joinService = new JoinService();
