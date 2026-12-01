import translations, { TranslationKey } from '../configs/translations';
import { t as localT } from '../configs/i18n';
import { useLanguage } from '../contexts/LanguageContext';
import { useApiTranslations } from './useApiTranslations';
import { propertyApplicationTranslations } from "../configs/propertyApplicationTranslations";
import { financialT } from '../configs/financialTranslations';
import { thunesT } from '../configs/thunesTranslations';
import { groceryT } from '../configs/groceryTranslations';
import { commerceT } from '../configs/commerce';

export type TranslationParams = Record<string, string | number>;

function interpolate(text: string, params?: TranslationParams): string {
  if (!params) return text;
  let result = Object.entries(params).reduce(
    (acc, [name, value]) =>
      acc
        // Double-brace first so {{count}} is not partially eaten by {count}.
        .replace(new RegExp(`\\{\\{${name}\\}\\}`, 'g'), String(value))
        .replace(new RegExp(`\\{${name}\\}`, 'g'), String(value)),
    text,
  );
  // API / gettext-style strings sometimes use positional {0} for the count.
  const count = params.count ?? params['0'];
  if (count !== undefined && /\{0\}/.test(result)) {
    result = result.replace(/\{0\}/g, String(count));
  }
  return result;
}

export function useTranslation() {
  const { languageCode, setLanguage, isReady } = useLanguage();
  const apiTranslations = useApiTranslations(languageCode);

  function t(key: string, fallback?: string, params?: TranslationParams): string {
    const table = {
      ...translations[languageCode],
      ...propertyApplicationTranslations[languageCode],
    } as Record<string, string>;
    const groceryValue = groceryT(languageCode, key);
    const financialValue = financialT(languageCode, key);
    const en = {
      ...translations.en,
      ...propertyApplicationTranslations.en,
    } as Record<string, string>;
    const localValue = table[key] ?? (() => {
      const staticVal = localT(key as TranslationKey, languageCode);
      return staticVal !== key ? staticVal : undefined;
    })();
    const enValue = en[key];
    const apiValue = apiTranslations[key];

    let value: string | undefined;
    const thunesValue = thunesT(languageCode, key);
    const commerceValue = commerceT(languageCode, key);
    if (commerceValue) {
      value = commerceValue;
    } else if (thunesValue && thunesValue !== key) {
      value = thunesValue;
    } else if (financialValue && financialValue !== key) {
      value = financialValue;
    } else if (groceryValue) {
      value = groceryValue;
    } else if (apiValue) {
      if (
        languageCode !== 'en' &&
        localValue &&
        enValue &&
        apiValue === enValue &&
        localValue !== enValue
      ) {
        value = localValue;
      } else {
        value = apiValue;
      }
    } else {
      value = localValue ?? enValue;
    }

    const resolved = value ?? fallback ?? key;
    return interpolate(resolved, params);
  }

  return { t, languageCode, setLanguage, isReady, apiTranslations };
}
