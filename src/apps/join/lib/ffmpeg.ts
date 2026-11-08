import { ChildProcess, spawn } from 'child_process';
import readline from 'readline';

import { ProbedStream, parseProgressSeconds } from './concat';

const MAX_ERROR_LINES = 6;

function missingBinary(name: string) {
  return new Error(
    `${name} not found on PATH; install ffmpeg (e.g. \`brew install ffmpeg\`) and try again`,
  );
}

function lastLines(text: string) {
  return text.trim().split('\n').slice(-MAX_ERROR_LINES).join('\n');
}

export type Probe = {
  duration: number;
  streams: ProbedStream[];
};

export function probe(file: string) {
  return new Promise<Probe>((resolve, reject) => {
    const child = spawn('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration:stream=codec_type,codec_name,width,height,pix_fmt,sample_rate,channels',
      '-of',
      'json',
      file,
    ]);

    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.stderr.on('data', (chunk) => (stderr += chunk));

    child.on('error', (error: NodeJS.ErrnoException) =>
      reject(error.code === 'ENOENT' ? missingBinary('ffprobe') : error),
    );

    child.on('close', (code) => {
      if (code !== 0) {
        return reject(
          new Error(lastLines(stderr) || `ffprobe exited with code ${code}`),
        );
      }

      try {
        const parsed = JSON.parse(stdout) as {
          format?: { duration?: string };
          streams?: ProbedStream[];
        };

        resolve({
          duration: Number(parsed.format?.duration) || 0,
          streams: parsed.streams ?? [],
        });
      } catch {
        reject(new Error('could not read ffprobe output'));
      }
    });
  });
}

/**
 * Runs ffmpeg, reporting encoded time in seconds as it goes. Resolves once
 * ffmpeg exits cleanly; otherwise rejects with the tail of its error output.
 */
export function runFfmpeg(
  args: string[],
  onProgress: (seconds: number) => void,
  onSpawn?: (child: ChildProcess) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(
      'ffmpeg',
      [
        '-hide_banner',
        '-nostats',
        '-loglevel',
        'error',
        '-progress',
        'pipe:1',
        ...args,
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] },
    );

    onSpawn?.(child);

    let stderr = '';
    child.stderr.on('data', (chunk) => (stderr += chunk));

    readline.createInterface({ input: child.stdout }).on('line', (line) => {
      const seconds = parseProgressSeconds(line);
      if (seconds !== undefined) onProgress(seconds);
    });

    child.on('error', (error: NodeJS.ErrnoException) =>
      reject(error.code === 'ENOENT' ? missingBinary('ffmpeg') : error),
    );

    child.on('close', (code, signal) => {
      if (code === 0) return resolve();

      reject(
        new Error(
          lastLines(stderr) ||
            (signal
              ? `ffmpeg was stopped (${signal})`
              : `ffmpeg exited with code ${code}`),
        ),
      );
    });
  });
}
