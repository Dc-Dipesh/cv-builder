import { Body, Controller, Get, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  type ChangePasswordInput,
  changePasswordSchema,
  type LoginInput,
  loginSchema,
  type Session,
  sessionSchema,
  sessionUserSchema,
} from '@europass/shared';
import type { CookieOptions, Request, Response } from 'express';
import { ApiAuthenticated, ApiResult } from '../common/api-docs.js';
import { AppConfig } from '../config/config.module.js';
import { AllowPendingPasswordChange, type AuthUser, CurrentUser, Public } from './auth-user.js';
import { AuthService, type SessionWithCookie } from './auth.service.js';
import { ATTEMPTS_PER_MINUTE } from './shared-throttler-storage.js';
import type { ClientInfo } from './tokens.service.js';
import { TrustedOriginGuard } from './trusted-origin.guard.js';

export const REFRESH_COOKIE = 'refresh_token';

const clientInfo = (request: Request): ClientInfo => ({
  ip: request.ip ?? null,
  userAgent: request.get('user-agent') ?? null,
});

const refreshCookie = (request: Request): string | undefined => {
  const value: unknown = request.cookies?.[REFRESH_COOKIE];
  return typeof value === 'string' ? value : undefined;
};

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: AppConfig,
  ) {}

  @Public()
  @Throttle({ default: { limit: ATTEMPTS_PER_MINUTE, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Sign in. Sets the refresh token as an HttpOnly cookie.' })
  @ApiResult(sessionSchema, { errors: [400, 401, 403, 429] })
  async login(
    @Body({ schema: loginSchema }) body: LoginInput,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Session> {
    return this.respond(response, await this.auth.login(body, clientInfo(request)));
  }

  @Public()
  @UseGuards(TrustedOriginGuard)
  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Exchange the refresh cookie for a new access token' })
  @ApiResult(sessionSchema, { errors: [401, 403] })
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Session> {
    return this.respond(
      response,
      await this.auth.refresh(refreshCookie(request), clientInfo(request)),
    );
  }

  @Public()
  @UseGuards(TrustedOriginGuard)
  @Post('logout')
  @HttpCode(204)
  @ApiOperation({ summary: 'Sign out and revoke this session' })
  @ApiResponse({ status: 204, description: 'Signed out' })
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.logout(refreshCookie(request), request.ip ?? null);
    response.clearCookie(REFRESH_COOKIE, this.cookieOptions());
  }

  @ApiAuthenticated()
  @AllowPendingPasswordChange()
  @Throttle({ default: { limit: ATTEMPTS_PER_MINUTE, ttl: 60_000 } })
  @Post('change-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Change your own password. Signs out every other device.' })
  @ApiResult(sessionSchema, { errors: [400, 429] })
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Body({ schema: changePasswordSchema }) body: ChangePasswordInput,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Session> {
    return this.respond(response, await this.auth.changePassword(user, body, clientInfo(request)));
  }

  @ApiAuthenticated()
  @AllowPendingPasswordChange()
  @Get('me')
  @ApiOperation({ summary: 'The signed-in account' })
  @ApiResult(sessionUserSchema)
  me(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }

  private respond(response: Response, { session, refreshToken }: SessionWithCookie): Session {
    response.cookie(REFRESH_COOKIE, refreshToken, {
      ...this.cookieOptions(),
      maxAge: this.config.env.REFRESH_TOKEN_TTL_DAYS * 86_400_000,
    });
    return session;
  }

  private cookieOptions(): CookieOptions {
    const sameSite = this.config.env.COOKIE_SAME_SITE;
    return {
      httpOnly: true,
      // Browsers drop SameSite=None cookies that are not Secure.
      secure: this.config.isProduction || sameSite === 'none',
      sameSite,
      path: '/api/auth',
    };
  }
}
