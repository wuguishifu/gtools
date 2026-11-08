import { compare } from './apps/compare/compare';
import { crop } from './apps/crop/crop';
import { diff } from './apps/diff/diff';
import { join } from './apps/join/join';
import { pixelDrain } from './apps/pixel-drain/pd';
import { CommandModule, program } from './global/program/program';

const commands: CommandModule[] = [compare, crop, diff, join, pixelDrain];

for (const register of commands) register(program);

await program.parseAsync();
