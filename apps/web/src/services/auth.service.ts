import { type ChangePasswordInput, type LoginInput, type Session, sessionSchema } from '@europass/shared';
import { authHttp, http } from '@/lib/api';

export const authService = {
  async login(input: LoginInput): Promise<Session> {
    return sessionSchema.parse((await authHttp.post('/auth/login', input)).data);
  },
  async logout(): Promise<void> {
    await authHttp.post('/auth/logout');
  },
  async changePassword(input: ChangePasswordInput): Promise<Session> {
    // The answer sets a new refresh cookie, so this one request also needs credentials.
    const { data } = await http.post('/auth/change-password', input, { withCredentials: true });
    return sessionSchema.parse(data);
  },
};
