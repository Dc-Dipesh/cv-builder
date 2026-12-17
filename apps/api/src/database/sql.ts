import { Prisma } from '../generated/prisma/client.js';

/** COUNT and SUM come back from raw queries as bigint. Amounts stay far below 2^53. */
export function toNumber(value: bigint | number | null | undefined): number {
  return Number(value ?? 0);
}

/** Case-insensitive "contains" pattern with LIKE wildcards in the input taken literally. */
export function containsPattern(search: string): string {
  return `%${search.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
}

export function whereAll(conditions: Prisma.Sql[]): Prisma.Sql {
  return conditions.length > 0
    ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`
    : Prisma.empty;
}
