"use client";

import { createContext, useContext, type ReactNode } from "react";
import { DICTS, DEFAULT_LANG, type Labels, type Lang } from "@/lib/labels";

/**
 * Gives every client component the labels for the store's chosen language.
 * The root layout reads `settings.language` on the server and passes it in;
 * when no provider is present (e.g. a stray error boundary) everything falls
 * back to the Cebuano dictionary.
 */
const I18nContext = createContext<{ lang: Lang; L: Labels }>({
  lang: DEFAULT_LANG,
  L: DICTS[DEFAULT_LANG],
});

export function I18nProvider({
  lang,
  children,
}: {
  lang: Lang;
  children: ReactNode;
}) {
  return (
    <I18nContext.Provider value={{ lang, L: DICTS[lang] }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): { lang: Lang; L: Labels } {
  return useContext(I18nContext);
}

/** Labels for the current language, e.g. `const L = useLabels();`. */
export function useLabels(): Labels {
  return useContext(I18nContext).L;
}
