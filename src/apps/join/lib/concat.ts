import path from 'path';

/**
 * Builds an ffmpeg concat demuxer list. Paths are made absolute because the
 * demuxer resolves relative entries against the list file's directory, which
 * lives in a temp folder rather than where the command was run.
 */
export function buildConcatList(inputs: string[]) {
  return inputs
    .map((input) => {
      if (/[\r\n]/.test(input)) {
        throw new Error(
          `file names with line breaks are not supported: ${input}`,
        );
      }

      // Inside single quotes the only special character is the quote itself,
      // written by closing the quote, escaping one, and reopening.
      const escaped = path.resolve(input).replaceAll("'", "'\\''");
      return `file '${escaped}'`;
    })
    .join('\n')
    .concat('\n');
}

/** `clip.mp4` → `clip-joined.mp4`, next to the first input. */
export function defaultOutputPath(firstInput: string) {
  const { dir, name, ext } = path.parse(firstInput);
  return path.join(dir, `${name}-joined${ext}`);
}

export type ProbedStream = {
  codec_type?: string;
  codec_name?: string;
  width?: number;
  height?: number;
  pix_fmt?: string;
  sample_rate?: string;
  channels?: number;
};

/**
 * The parameters that must match for the concat demuxer to stream-copy files
 * back to back. Data and subtitle tracks are ignored since ffmpeg's default
 * stream selection only carries one video and one audio stream.
 */
export function describeStreams(streams: ProbedStream[]) {
  return streams
    .flatMap((stream) => {
      switch (stream.codec_type) {
        case 'video':
          // Cover art in audio files shows up as a single-frame video stream.
          if (stream.codec_name === 'mjpeg' || stream.codec_name === 'png')
            return [];
          return [
            `video ${stream.codec_name} ${stream.width}x${stream.height} ${stream.pix_fmt}`,
          ];
        case 'audio':
          return [
            `audio ${stream.codec_name} ${stream.sample_rate}Hz ${stream.channels}ch`,
          ];
        default:
          return [];
      }
    })
    .join(', ');
}

/** Reads `out_time_us` from ffmpeg's `-progress` key=value output. */
export function parseProgressSeconds(line: string) {
  const match = /^out_time_us=(\d+)$/.exec(line.trim());
  return match ? Number(match[1]) / 1_000_000 : undefined;
}
