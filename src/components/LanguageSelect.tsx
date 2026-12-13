import { Menu } from "glisse";
import { Check, Globe } from "lucide-react";
import { useTranslation } from "../i18n/useTranslation";
import { Language } from "../i18n/translations";

/** Language options: labels use each language's endonym, avoiding the mismatch of writing Japanese names in Chinese. */
const LANGUAGES: { code: Language; label: string; short: string }[] = [
  { code: "en", label: "English", short: "EN" },
  { code: "zh", label: "中文", short: "中文" },
  { code: "ja", label: "日本語", short: "日本語" },
  { code: "ko", label: "한국어", short: "한국어" },
];

/**
 * Language picker powered by Glisse Menu so it opens in-place with Liquid Glass
 * and avoids native <select> popups in WebView2.
 */
export function LanguageSelect({ variant: _variant = "outline" }: { variant?: "outline" | "ghost" }) {
  const { lang, setLanguage } = useTranslation();
  const current = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[0];

  return (
    <Menu
      aria-label={`Select language (${current.short})`}
      icon={<Globe />}
      align="end"
      items={LANGUAGES.map((l) => ({
        label: l.label,
        icon: l.code === lang ? <Check /> : undefined,
        onSelect: () => setLanguage(l.code),
      }))}
    />
  );
}
