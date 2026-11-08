import { createStore, useStore } from '@/global/store/store';

export type JoinInput = {
  label: string;
  duration: number;
};

type JoinStoreProps = {
  status: 'probing' | 'joining' | 'done';
  inputs: JoinInput[];
  outputLabel?: string;
  totalDuration: number;
  processedDuration: number;
  outputSize?: number;
  startedAt?: number;
  finishedAt?: number;
};

const initialState: JoinStoreProps = {
  status: 'probing',
  inputs: [],
  totalDuration: 0,
  processedDuration: 0,
};

export const joinStore = createStore<JoinStoreProps>(initialState);

export const joinStoreActions = {
  start: (outputLabel: string) =>
    joinStore.setState({
      status: 'probing',
      outputLabel,
      startedAt: Date.now(),
    }),
  startJoining: (inputs: JoinInput[]) =>
    joinStore.setState({
      status: 'joining',
      inputs,
      totalDuration: inputs.reduce((total, input) => total + input.duration, 0),
    }),
  setProgress: (processedDuration: number) =>
    joinStore.setState({ processedDuration }),
  finish: (outputSize: number) =>
    joinStore.setState((previous) => ({
      ...previous,
      status: 'done',
      processedDuration: previous.totalDuration,
      outputSize,
      finishedAt: Date.now(),
    })),
};

export function useJoinStore() {
  return useStore(joinStore);
}
