/** Words up to this length always fit the narrowest column. */
const LONGEST_WHOLE_WORD = 22;
const LONGEST_PIECE = 14;

/**
 * Where a line may end inside a word. Ordinary words stay whole, because names and job titles must
 * never be hyphenated. Web addresses and other very long words may break, after punctuation where
 * possible, and nothing is added to the text: a copied address still works.
 */
export function breakWord(word: string): { string: string; hyphen: null }[] {
  if (word.length <= LONGEST_WHOLE_WORD) return [{ string: word, hyphen: null }];
  return (word.match(/[^/.\-_@?&=#+,:;]*[/.\-_@?&=#+,:;]+|[^/.\-_@?&=#+,:;]+/g) ?? [word])
    .flatMap((part) =>
      part.length <= LONGEST_WHOLE_WORD ? [part] : splitEvery(part, LONGEST_PIECE),
    )
    .map((string) => ({ string, hyphen: null }));
}

/** Splits between whole characters, so a letter is never parted from its accent or vowel sign. */
function splitEvery(text: string, length: number): string[] {
  const letters = [...new Intl.Segmenter().segment(text)].map(({ segment }) => segment);
  const pieces: string[] = [];
  for (let start = 0; start < letters.length; start += length) {
    pieces.push(letters.slice(start, start + length).join(''));
  }
  return pieces;
}
