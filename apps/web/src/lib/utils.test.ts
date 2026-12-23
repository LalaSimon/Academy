import { describe, expect, it } from 'vitest';
import { safeExternalUrl } from './utils';

describe('safeExternalUrl', () => {
  it('przepuszcza tylko http(s)', () => {
    expect(safeExternalUrl('https://example.com/a')).toBe('https://example.com/a');
    expect(safeExternalUrl('javascript:alert(1)')).toBeUndefined();
    expect(safeExternalUrl(' javascript:alert(1)//https://x.pl')).toBeUndefined();
    expect(safeExternalUrl('data:text/html,<script>1</script>')).toBeUndefined();
  });
});
