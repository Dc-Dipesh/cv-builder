import { Injectable } from '@nestjs/common';
import type { RoleName } from '@europass/shared';
import { ApiException } from '../common/api.exception.js';
import type { Db } from '../database/prisma.service.js';

@Injectable()
export class RolesService {
  async idOf(name: RoleName, db: Db): Promise<number> {
    const role = await db.role.findUnique({ where: { name }, select: { id: true } });
    if (!role) throw new Error(`Role ${name} is missing. Run the database seed.`);
    return role.id;
  }

  /**
   * Refuses to leave the platform without an active administrator. Locking the role row makes two
   * administrators removing each other at the same moment take turns.
   */
  async assertAnotherActiveAdmin(exceptUserId: string, db: Db): Promise<void> {
    await db.$queryRaw`SELECT id FROM roles WHERE name = 'ADMIN' FOR NO KEY UPDATE`;
    const others = await db.user.count({
      where: { id: { not: exceptUserId }, isActive: true, role: { name: 'ADMIN' } },
    });
    if (others === 0) {
      throw ApiException.conflict('This is the only active administrator, so it must stay active');
    }
  }
}
