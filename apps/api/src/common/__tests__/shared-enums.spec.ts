import * as shared from '@academy/shared';
import { $Enums } from '@prisma/client';

// How classes are charged never leaves the API
const API_ONLY = ['ClassBilling'];

describe('@academy/shared', () => {
  it.each(Object.keys($Enums).filter((name) => !API_ONLY.includes(name)))(
    '%s has the same values as the database',
    (name) => {
      expect(shared[name as keyof typeof shared]).toEqual(
        $Enums[name as keyof typeof $Enums],
      );
    },
  );
});
