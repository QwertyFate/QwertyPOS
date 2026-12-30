import { cache } from "react";
import { DICTS, DEFAULT_LANG, isLang, type Labels, type Lang } from "./labels";
import { getSettings } from "./settings";

/**
 * Language helpers for server components and server actions.
 *
 * The language is a store-wide setting (`settings.language`), so there is one
 * language for the POS and the Admin panel at a time. If the database cannot
 * be reached we fall back to Cebuano so the error screen still renders.
 *
 * `cache` memoizes per request, so a page that reads the language from both
 * its layout and its actions only hits the database once.
 */
export const getLang = cache(async (): Promise<Lang> => {
  try {
    const settings = await getSettings();
    return isLang(settings.language) ? settings.language : DEFAULT_LANG;
  } catch {
    return DEFAULT_LANG;
  }
});

export const getLabels = cache(async (): Promise<Labels> => {
  return DICTS[await getLang()];
});

