/**
 * The game's content, ready for the app to use.
 * The build has already checked the file (see vite.config.ts), so the phone does
 * not need to download or run the checking code.
 */
import raw from '../../content/game-data.json';
import type { GameData } from './gameDataSchema.ts';

export const gameData = raw as unknown as GameData;
