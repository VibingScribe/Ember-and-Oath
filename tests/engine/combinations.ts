/** Test helper: every possible selection from a list, from none of it to all of it. */
export function everyCombination(items: readonly string[]): string[][] {
  return items.reduce<string[][]>((sets, item) => [...sets, ...sets.map((set) => [...set, item])], [[]]);
}
