import { ErrorBoundaryProvider } from '@/global/error/error-boundary-provider';
import { defineCommand } from '@/global/program/program';
import { Command } from 'commander';
import { render } from 'ink';

import { JoinManager } from './join-manager';
import { defaultOutputPath } from './lib/concat';

export const join = defineCommand((program) => {
  program
    .command('join')
    .description(
      'Join videos end to end with ffmpeg, without re-encoding (inputs must share codecs and resolution)',
    )
    .argument('<files...>', 'videos to join, in order')
    .option(
      '-o, --output <file>',
      'where to write the result (default: <first file>-joined.<ext>)',
    )
    .option('-f, --force', 'overwrite the output file if it already exists')
    .action(
      (
        inputs: string[],
        options: { output?: string; force?: boolean },
        command: Command,
      ) => {
        if (inputs.length < 2) {
          command.error('error: join needs at least two files');
        }

        render(
          <ErrorBoundaryProvider>
            <JoinManager
              inputs={inputs}
              options={{
                output: options.output ?? defaultOutputPath(inputs[0]),
                force: options.force === true,
              }}
            />
          </ErrorBoundaryProvider>,
        );
      },
    );
});
