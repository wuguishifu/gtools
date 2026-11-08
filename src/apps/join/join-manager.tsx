import { fatal } from '@/global/error/error-boundary-provider';
import { useApp } from 'ink';
import { useEffect, useRef } from 'react';

import { JoinProgress } from './join-progress';
import { JoinOptions, joinService } from './lib/join-service';

type JoinManagerProps = {
  inputs: string[];
  options: JoinOptions;
};

export function JoinManager({ inputs, options }: JoinManagerProps) {
  const { exit } = useApp();
  const argsRef = useRef({ inputs, options });

  useEffect(() => {
    const { inputs, options } = argsRef.current;

    joinService
      .join(inputs, options)
      .then(() => exit())
      .catch((error) =>
        fatal(error instanceof Error ? error.message : String(error)),
      );
  }, [exit]);

  return <JoinProgress />;
}
