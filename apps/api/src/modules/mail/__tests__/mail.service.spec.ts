import { ConfigService } from '@nestjs/config';
import { MailService } from '../mail.service';

describe('MailService', () => {
  it('escapuje HTML z danych użytkownika, zachowując działający link', async () => {
    const service = new MailService({
      getOrThrow: () => 're_test',
      get: () => undefined,
    } as unknown as ConfigService);
    const send = jest.spyOn(service, 'send').mockResolvedValue();

    await service.sendVerificationEmail({
      to: 'ofiara@example.com',
      firstName: '<a href="//evil.test">Zwrot</a>',
      verifyUrl: 'https://academy.pl/verify-email?token=abc',
    });

    const { html } = send.mock.calls[0][0];
    expect(html).not.toContain('<a href="//evil.test">');
    expect(html).toContain('&lt;a href=&quot;//evil.test&quot;&gt;');
    expect(html).toContain('href="https://academy.pl/verify-email?token=abc"');
  });
});
