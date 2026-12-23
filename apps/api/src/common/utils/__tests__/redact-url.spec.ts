import { redactUrl } from '../redact-url';

describe('redactUrl', () => {
  it('ukrywa token i zostawia resztę adresu', () => {
    expect(redactUrl('/auth/verify-email?token=sekret&x=1')).toBe(
      '/auth/verify-email?token=***&x=1',
    );
    expect(redactUrl('/a?x=1&token=sekret')).toBe('/a?x=1&token=***');
    expect(redactUrl('/classes?page=2')).toBe('/classes?page=2');
  });
});
