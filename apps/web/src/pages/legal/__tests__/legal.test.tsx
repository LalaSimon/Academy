import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { LEGAL_EFFECTIVE_FROM } from '@/lib/company';
import PrivacyPage from '../PrivacyPage';
import TermsPage from '../TermsPage';

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});

it.each([
  ['terms', TermsPage],
  ['privacy policy', PrivacyPage],
])('%s: is marked as a draft, or in force without any gaps', (_, Page) => {
  render(<MemoryRouter><Page /></MemoryRouter>);
  if (LEGAL_EFFECTIVE_FROM) expect(screen.queryAllByText(/do uzupełnienia/)).toHaveLength(0);
  else expect(screen.getByRole('note')).toHaveTextContent('jeszcze nie obowiązuje');
});
