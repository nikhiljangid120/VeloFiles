import { locale } from "nsh";
import { t as hostText } from "nsh/i18n";

type Catalog = Record<string, string>;
export function translator(en: Catalog, zh: Catalog, fallback = hostTextProxy) {
  return (key: string, args?: Record<string, string | number>): string => {
    const text = (locale().toLowerCase().startsWith("zh") ? zh[key] : undefined) ?? en[key];
    if (typeof text !== "string") return fallback(key, args);
    return text.replace(/%\{([^}]+)\}/g, (token, name) => String(args?.[name] ?? token));
  };
}
function hostTextProxy(key: string, args?: Record<string, string | number>): string {
  return (hostText as (key: string, args?: Record<string, string | number>) => string)(key, args);
}
