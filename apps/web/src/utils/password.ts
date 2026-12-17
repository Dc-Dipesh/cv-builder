// No look-alikes such as 0/O or 1/l, because temporary passwords are often read out or retyped.
const LOWER = 'abcdefghijkmnpqrstuvwxyz';
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const DIGITS = '23456789';

function pick(alphabet: string): string {
  // Values past the last full multiple are thrown away so that every character is equally likely.
  const limit = 256 - (256 % alphabet.length);
  for (;;) {
    const [value = 0] = crypto.getRandomValues(new Uint8Array(1));
    if (value < limit) return alphabet.charAt(value % alphabet.length);
  }
}

/** Four groups of four, such as "kT7m-Wq3x-hP9d-Rz6n". Always satisfies the password rules. */
export function generatePassword(): string {
  const group = () => [pick(LOWER), pick(UPPER), pick(DIGITS), pick(LOWER + UPPER)].join('');
  return Array.from({ length: 4 }, group).join('-');
}
