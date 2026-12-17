import { parseMoneyToMinor } from '@europass/shared';
import { z } from 'zod';

/** A text input holding an amount. The form shows "1,250.50"; the result is 125050 paisa. */
export const moneyText = (options: { allowZero?: boolean } = {}) =>
  z.string().transform((text, context) => {
    const amountMinor = parseMoneyToMinor(text);
    if (amountMinor === null) {
      context.addIssue({
        code: 'custom',
        message: text.trim() === '' ? 'Enter an amount' : 'Enter an amount such as 1,250 or 1250.50',
      });
      return z.NEVER;
    }
    if (amountMinor === 0 && !options.allowZero) {
      context.addIssue({ code: 'custom', message: 'Enter an amount greater than zero' });
      return z.NEVER;
    }
    return amountMinor;
  });
