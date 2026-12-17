import { Injectable } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';

// OWASP's recommended Argon2id minimum; about 19 MiB per hash, which suits small free-tier servers.
// Argon2id is the library's default algorithm.
const OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

@Injectable()
export class PasswordService {
  private decoy: Promise<string> | undefined;

  hash(password: string): Promise<string> {
    return hash(password, OPTIONS);
  }

  /**
   * Pass null when the account does not exist: a real hash is still computed, so response time
   * does not reveal which email addresses have accounts.
   */
  async matches(passwordHash: string | null, password: string): Promise<boolean> {
    if (passwordHash !== null) return verify(passwordHash, password);
    this.decoy ??= this.hash('decoy password for unknown accounts');
    await verify(await this.decoy, password);
    return false;
  }
}
