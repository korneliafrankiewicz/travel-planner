import type { common as en } from '../en/common';
import type { Translations } from '../../types';

export const common: Translations<typeof en> = {
  password: {
    show: 'Pokaż hasło',
    hide: 'Ukryj hasło',
  },
  optional: 'Opcjonalne',
  back: 'Wstecz',
  tabs: {
    trips: 'Podróże',
    settings: 'Ustawienia',
  },
};
