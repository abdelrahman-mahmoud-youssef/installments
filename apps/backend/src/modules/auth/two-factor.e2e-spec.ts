import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import { Role } from '@prisma/client';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { authenticator } from 'otplib';
import { encrypt } from '../../common/crypto';
import { hashPassword } from '../../common/password';
import { PrismaService } from '../../prisma/prisma.service';
import { prepareTestDatabase } from '../../test-support/test-database';
import { MailService } from '../mail/mail.service';
import { UsersService } from '../users/users.service';
import { AccountDeletionService } from './account-deletion.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { JwtStrategy } from './jwt.strategy';

const JWT_SECRET = 'e2e-jwt-secret-that-is-long-enough';
const TWO_FACTOR_KEY = 'e2e-two-factor-key-that-is-long-enough';
const PASSWORD = 'correct-horse-battery';
const BACKUP_CODE = 'ABCDE-12345';
const SUBSCRIPTION_DAYS_MS = 30 * 86_400_000;

interface OwnerFixture {
  userId: string;
  tenantId: string;
  email: string;
  secret: string;
}

describe('two-factor authentication', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwt: JwtService;
  let baseUrl: string;

  beforeAll(async () => {
    prepareTestDatabase();
    const moduleRef = await Test.createTestingModule({
      imports: [
        PassportModule,
        JwtModule.register({ secret: JWT_SECRET, signOptions: { expiresIn: '1h' } }),
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET, TWO_FACTOR_ENCRYPTION_KEY: TWO_FACTOR_KEY })],
        }),
      ],
      controllers: [AuthController],
      providers: [
        PrismaService,
        AuthService,
        AccountDeletionService,
        UsersService,
        JwtStrategy,
        { provide: MailService, useValue: { sendEmail: jest.fn() } },
        { provide: APP_GUARD, useClass: JwtAuthGuard },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    await app.listen(0);
    baseUrl = await app.getUrl();
    prisma = app.get(PrismaService);
    jwt = app.get(JwtService);
  }, 120_000);

  afterAll(async () => {
    await app.close();
  });

  async function createOwnerWithTwoFactor(): Promise<OwnerFixture> {
    const suffix = randomUUID();
    const secret = authenticator.generateSecret();
    const tenant = await prisma.tenant.create({
      data: {
        name: `Shop ${suffix}`,
        slug: `shop-${suffix}`,
        subscriptionExpiresOn: new Date(Date.now() + SUBSCRIPTION_DAYS_MS),
      },
    });
    const owner = await prisma.user.create({
      data: {
        tenantId: tenant.id,
        name: 'Owner',
        email: `owner-${suffix}@example.com`,
        passwordHash: await hashPassword(PASSWORD),
        role: Role.ADMIN,
        twoFactorEnabled: true,
        twoFactorSecret: encrypt(secret, TWO_FACTOR_KEY),
        twoFactorBackupCodes: { create: { codeHash: await hashPassword(BACKUP_CODE) } },
      },
    });
    return { userId: owner.id, tenantId: tenant.id, email: owner.email, secret };
  }

  function post(path: string, body: unknown, token?: string): Promise<Response> {
    return fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
  }

  async function startChallenge(email: string): Promise<string> {
    const response = await post('/auth/login', { email, password: PASSWORD });
    const { challengeToken } = (await response.json()) as { challengeToken: string };
    return challengeToken;
  }

  function sessionFor(owner: OwnerFixture): Promise<string> {
    return jwt.signAsync({ sub: owner.userId, tenantId: owner.tenantId, role: Role.ADMIN, email: owner.email });
  }

  async function createResetToken(userId: string): Promise<string> {
    const rawToken = randomBytes(32).toString('hex');
    await prisma.passwordResetToken.create({
      data: {
        userId,
        tokenHash: createHash('sha256').update(rawToken).digest('hex'),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });
    return rawToken;
  }

  it('asks for a two-factor code after a password reset instead of signing in', async () => {
    const owner = await createOwnerWithTwoFactor();
    const token = await createResetToken(owner.userId);

    const reset = await post('/auth/reset-password', { token, newPassword: 'a-brand-new-password' });

    expect(reset.status).toBe(200);
    const body = (await reset.json()) as Record<string, unknown>;
    expect(body).toMatchObject({ requiresTwoFactor: true });
    expect(body).not.toHaveProperty('accessToken');
  });

  it('refuses setup while two-factor authentication is on and keeps the current secret working', async () => {
    const owner = await createOwnerWithTwoFactor();
    const token = await sessionFor(owner);

    const setup = await post('/auth/2fa/setup', {}, token);

    expect(setup.status).toBe(409);
    const challengeToken = await startChallenge(owner.email);
    const verify = await post('/auth/2fa/verify', { challengeToken, code: authenticator.generate(owner.secret) });
    expect(verify.status).toBe(200);
  });

  it('accepts a backup code only once when it is sent twice at the same time', async () => {
    const owner = await createOwnerWithTwoFactor();
    const [firstChallenge, secondChallenge] = await Promise.all([
      startChallenge(owner.email),
      startChallenge(owner.email),
    ]);

    const responses = await Promise.all([
      post('/auth/2fa/verify', { challengeToken: firstChallenge, code: BACKUP_CODE }),
      post('/auth/2fa/verify', { challengeToken: secondChallenge, code: BACKUP_CODE }),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 400]);
  });
});
