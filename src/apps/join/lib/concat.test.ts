import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  buildConcatList,
  defaultOutputPath,
  describeStreams,
  parseProgressSeconds,
} from './concat';

describe('buildConcatList', () => {
  it('lists absolute paths in order', () => {
    assert.equal(
      buildConcatList(['/a/one.mp4', 'two.mp4']),
      `file '/a/one.mp4'\nfile '${path.resolve('two.mp4')}'\n`,
    );
  });

  it('escapes single quotes', () => {
    assert.equal(
      buildConcatList(["/clips/it's here.mp4"]),
      "file '/clips/it'\\''s here.mp4'\n",
    );
  });

  it('rejects line breaks in file names', () => {
    assert.throws(() => buildConcatList(['/a/b\nc.mp4']), /line breaks/);
  });
});

describe('defaultOutputPath', () => {
  it('suffixes the first file name and keeps its extension', () => {
    assert.equal(defaultOutputPath('/v/clip.mov'), '/v/clip-joined.mov');
    assert.equal(defaultOutputPath('clip.mp4'), 'clip-joined.mp4');
  });
});

describe('describeStreams', () => {
  const video = {
    codec_type: 'video',
    codec_name: 'h264',
    width: 1920,
    height: 1080,
    pix_fmt: 'yuv420p',
  };
  const audio = {
    codec_type: 'audio',
    codec_name: 'aac',
    sample_rate: '48000',
    channels: 2,
  };

  it('describes audio and video streams', () => {
    assert.equal(
      describeStreams([video, audio]),
      'video h264 1920x1080 yuv420p, audio aac 48000Hz 2ch',
    );
  });

  it('ignores data streams and cover art', () => {
    assert.equal(
      describeStreams([
        { codec_type: 'data', codec_name: 'bin_data' },
        { codec_type: 'video', codec_name: 'mjpeg', width: 600, height: 600 },
        audio,
      ]),
      'audio aac 48000Hz 2ch',
    );
  });

  it('differs when resolution differs', () => {
    assert.notEqual(
      describeStreams([video]),
      describeStreams([{ ...video, width: 1280, height: 720 }]),
    );
  });
});

describe('parseProgressSeconds', () => {
  it('reads out_time_us', () => {
    assert.equal(parseProgressSeconds('out_time_us=2500000'), 2.5);
  });

  it('ignores other keys and unset values', () => {
    assert.equal(parseProgressSeconds('frame=10'), undefined);
    assert.equal(parseProgressSeconds('out_time_us=N/A'), undefined);
  });
});
