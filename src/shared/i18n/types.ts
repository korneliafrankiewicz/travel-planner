import type { auth } from './locales/en/auth';
import type { common } from './locales/en/common';
import type { profile } from './locales/en/profile';
import type { settings } from './locales/en/settings';
import type { trips } from './locales/en/trips';

export type AppLanguage = 'en' | 'pl';

// English only needs `_one` and `_other`; other languages (e.g. Polish) need more plural suffixes.
type ExtraPluralForms = {
  [Key in `${string}_${'zero' | 'two' | 'few' | 'many'}`]?: string;
};

export type Translations<T> = {
  [K in keyof T]: T[K] extends string ? string : Translations<T[K]>;
} & ExtraPluralForms;

export type Resources = {
  common: typeof common;
  auth: typeof auth;
  profile: typeof profile;
  settings: typeof settings;
  trips: typeof trips;
};
