import { ProgressBar } from '@/global/components/progress-bar';
import { Spinner } from '@/global/components/spinner';
import { useElapsed } from '@/global/hooks/use-elapsed';
import { formatBytes } from '@/global/lib/format-bytes';
import { formatDuration } from '@/global/lib/format-duration';
import { Box, Text, useStdout } from 'ink';

import { useJoinStore } from './lib/join-store';

/** Media timestamps read better as a clock (1:02:03) than as "62m 03s". */
function formatTimestamp(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, '0');

  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

export function JoinProgress() {
  const {
    status,
    inputs,
    outputLabel,
    totalDuration,
    processedDuration,
    outputSize,
    startedAt,
    finishedAt,
  } = useJoinStore();

  const { stdout } = useStdout();
  const elapsed = useElapsed(startedAt, finishedAt);
  const barWidth = Math.max(10, Math.min(28, (stdout?.columns ?? 80) - 30));
  const done = status === 'done';
  const percent =
    totalDuration > 0
      ? Math.min(100, Math.floor((processedDuration / totalDuration) * 100))
      : 0;

  return (
    <Box flexDirection="column" paddingX={1} paddingY={1}>
      <Box gap={1}>
        <Text bold color="cyan">
          join
        </Text>
        {inputs.length > 0 && <Text>{`${inputs.length} files`}</Text>}
        <Text dimColor>→</Text>
        <Text dimColor>{outputLabel}</Text>
      </Box>

      {inputs.length > 0 && (
        <Box flexDirection="column" marginTop={1} marginLeft={2}>
          {inputs.map((input, index) => (
            // One wrapping <Text> run so long paths wrap rather than
            // squeezing the index and duration beside them.
            <Text key={`${index}:${input.label}`}>
              <Text dimColor>{`${index + 1}. `}</Text>
              {input.label}
              <Text dimColor>{` ${formatTimestamp(input.duration)}`}</Text>
            </Text>
          ))}
        </Box>
      )}

      <Box marginTop={1} gap={1}>
        {done ? <Text color="green">✔</Text> : <Spinner />}
        {status === 'probing' ? (
          <Text dimColor>reading files…</Text>
        ) : done ? (
          <>
            <Text color="green">joined</Text>
            <Text dimColor>
              {`· ${formatTimestamp(totalDuration)} · ${formatBytes(outputSize ?? 0)} · ${formatDuration(elapsed)}`}
            </Text>
          </>
        ) : (
          <>
            <ProgressBar
              value={processedDuration}
              total={totalDuration}
              width={barWidth}
            />
            <Text bold>{`${String(percent).padStart(3)}%`}</Text>
            <Text dimColor>
              {`${formatTimestamp(processedDuration)} / ${formatTimestamp(totalDuration)}`}
            </Text>
          </>
        )}
      </Box>
    </Box>
  );
}
