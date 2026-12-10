import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '../../../../messages/en.json';
import LoginPage from './page';

const authApi = vi.hoisted(() => ({ login: vi.fn(), verifyTwoFactor: vi.fn() }));
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));

vi.mock('@/lib/api/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/auth')>()),
  ...authApi,
}));
vi.mock('@/i18n/navigation', () => ({
  useRouter: () => router,
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));
vi.mock('@/components/auth/auth-shell', () => ({
  AuthShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));

function renderLoginPage() {
  return render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <LoginPage />
    </NextIntlClientProvider>,
  );
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('accepts a typed two-factor code after the password step and sends it', async () => {
    const user = userEvent.setup();
    authApi.login.mockResolvedValue({ requiresTwoFactor: true, challengeToken: 'challenge-token' });
    authApi.verifyTwoFactor.mockResolvedValue({ success: true });
    renderLoginPage();

    await user.type(screen.getByLabelText(messages.auth.login.email), 'owner@example.com');
    await user.type(screen.getByLabelText(messages.auth.login.password), 'correct-horse-battery');
    await user.click(screen.getByRole('button', { name: messages.auth.login.submit }));
    const codeField = await screen.findByLabelText(messages.auth.login.twoFactorCodeLabel);
    await user.type(codeField, '123456');

    expect(codeField).toHaveValue('123456');
    await user.click(screen.getByRole('button', { name: messages.auth.login.twoFactorSubmit }));
    expect(authApi.verifyTwoFactor).toHaveBeenCalledWith('challenge-token', '123456');
    expect(router.push).toHaveBeenCalled();
  });

  it('accepts a backup code in the same field', async () => {
    const user = userEvent.setup();
    authApi.login.mockResolvedValue({ requiresTwoFactor: true, challengeToken: 'challenge-token' });
    authApi.verifyTwoFactor.mockResolvedValue({ success: true });
    renderLoginPage();

    await user.type(screen.getByLabelText(messages.auth.login.email), 'owner@example.com');
    await user.type(screen.getByLabelText(messages.auth.login.password), 'correct-horse-battery');
    await user.click(screen.getByRole('button', { name: messages.auth.login.submit }));
    const codeField = await screen.findByLabelText(messages.auth.login.twoFactorCodeLabel);
    await user.type(codeField, 'ABCDE-12345');

    expect(codeField).toHaveValue('ABCDE-12345');
  });
});
