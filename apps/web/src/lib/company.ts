/** School details for the legal pages. `null` shows up there as a marked gap. */
export const COMPANY: Record<'name' | 'address' | 'taxId' | 'registry' | 'email' | 'phone', string | null> = {
  name: null,
  address: null,
  taxId: null,
  // CEIDG or KRS with the number
  registry: null,
  email: null,
  phone: null,
};

/** Set only after a lawyer approves both documents and every gap is filled. Until then they say "draft". */
export const LEGAL_EFFECTIVE_FROM: string | null = null;
