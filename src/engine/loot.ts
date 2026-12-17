/**
 * The d20 loot roll. The result is decided and saved when the session is logged,
 * before the player sees it, so closing the app can never change or lose it.
 */
import type { GameData } from '../data/gameDataSchema.ts';
import type { Loot, Wallet } from '../data/saveSchema.ts';

export type Rarity = Loot['rarity'];

/** A source of chance: a number from 0 up to, but not including, 1. Passed in so tests can repeat a roll. */
export type Rng = () => number;

/** What a face of the die is worth before any help. The build checks that every face has one result. */
export function rarityOf(data: GameData, roll: number): Rarity {
  return data.rules.loot.bands.find((band) => roll >= band.min && roll <= band.max)!.rarity;
}

/**
 * Rolls once. A common becomes uncommon for a weekly chest, or after several
 * commons in a row. Items the player does not own come first; once a tier is
 * complete, it pays Embers instead.
 */
export function rollLoot(data: GameData, wallet: Wallet, rng: Rng, isChest: boolean): Loot {
  const { die, pityAfterCommons, duplicateEmbers } = data.rules.loot;
  const roll = Math.floor(rng() * die) + 1;
  const natural = rarityOf(data, roll);
  const isRaised = natural === 'common' && (isChest || wallet.commonsInRow >= pityAfterCommons);
  const rarity = isRaised ? 'uncommon' : natural;
  const unowned = data.loot.filter((item) => item.rarity === rarity && !wallet.items.includes(item.id));
  const item = unowned[Math.floor(rng() * unowned.length)];
  return { roll, rarity, itemId: item?.id ?? null, embers: item ? 0 : duplicateEmbers[rarity] };
}
