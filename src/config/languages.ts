export interface LanguageConfig {
  code: string;
  name: string;
  nativeName: string;
  region: string;
  rtl: boolean;
  currencySymbol: string;
  dateFormat: string;
  numberFormat: 'comma' | 'period' | 'space';
  businessCulture: {
    formalityLevel: 'high' | 'medium' | 'low';
    directness: 'direct' | 'indirect';
    exampleTypes: string[];
  };
}

export const SUPPORTED_LANGUAGES: Record<string, LanguageConfig> = {
  "en-US": {
    code: "en-US",
    name: "English (United States)",
    nativeName: "English (United States)",
    region: "North America",
    rtl: false,
    currencySymbol: "$",
    dateFormat: "MM/DD/YYYY",
    numberFormat: "comma",
    businessCulture: {
      formalityLevel: "medium",
      directness: "direct",
      exampleTypes: ["SaaS startups", "e-commerce", "tech companies", "real estate"]
    }
  },
  "en-GB": {
    code: "en-GB",
    name: "English (United Kingdom)",
    nativeName: "English (United Kingdom)",
    region: "Europe",
    rtl: false,
    currencySymbol: "£",
    dateFormat: "DD/MM/YYYY",
    numberFormat: "comma",
    businessCulture: {
      formalityLevel: "high",
      directness: "indirect",
      exampleTypes: ["professional services", "finance", "retail", "consulting"]
    }
  },
  "es-ES": {
    code: "es-ES",
    name: "Spanish (Spain)",
    nativeName: "Español (España)",
    region: "Europe",
    rtl: false,
    currencySymbol: "€",
    dateFormat: "DD/MM/YYYY",
    numberFormat: "period",
    businessCulture: {
      formalityLevel: "high",
      directness: "indirect",
      exampleTypes: ["family businesses", "tourism", "retail", "hospitality"]
    }
  },
  "es-MX": {
    code: "es-MX",
    name: "Spanish (Mexico/LATAM)",
    nativeName: "Español (México)",
    region: "Latin America",
    rtl: false,
    currencySymbol: "$",
    dateFormat: "DD/MM/YYYY",
    numberFormat: "period",
    businessCulture: {
      formalityLevel: "high",
      directness: "indirect",
      exampleTypes: ["family businesses", "retail", "hospitality", "franchises"]
    }
  },
  "fr-FR": {
    code: "fr-FR",
    name: "French (France)",
    nativeName: "Français (France)",
    region: "Europe",
    rtl: false,
    currencySymbol: "€",
    dateFormat: "DD/MM/YYYY",
    numberFormat: "space",
    businessCulture: {
      formalityLevel: "high",
      directness: "indirect",
      exampleTypes: ["luxury brands", "fashion", "gastronomy", "professional services"]
    }
  },
  "fr-CA": {
    code: "fr-CA",
    name: "French (Canada)",
    nativeName: "Français (Canada)",
    region: "North America",
    rtl: false,
    currencySymbol: "$",
    dateFormat: "YYYY-MM-DD",
    numberFormat: "space",
    businessCulture: {
      formalityLevel: "medium",
      directness: "indirect",
      exampleTypes: ["services", "technology", "retail", "manufacturing"]
    }
  },
  "de-DE": {
    code: "de-DE",
    name: "German",
    nativeName: "Deutsch",
    region: "Europe",
    rtl: false,
    currencySymbol: "€",
    dateFormat: "DD.MM.YYYY",
    numberFormat: "period",
    businessCulture: {
      formalityLevel: "high",
      directness: "direct",
      exampleTypes: ["manufacturing", "engineering", "automotive", "SMEs"]
    }
  },
  "pt-BR": {
    code: "pt-BR",
    name: "Portuguese (Brazil)",
    nativeName: "Português (Brasil)",
    region: "South America",
    rtl: false,
    currencySymbol: "R$",
    dateFormat: "DD/MM/YYYY",
    numberFormat: "period",
    businessCulture: {
      formalityLevel: "medium",
      directness: "indirect",
      exampleTypes: ["retail", "e-commerce", "services", "franchises"]
    }
  },
  "pt-PT": {
    code: "pt-PT",
    name: "Portuguese (Portugal)",
    nativeName: "Português (Portugal)",
    region: "Europe",
    rtl: false,
    currencySymbol: "€",
    dateFormat: "DD/MM/YYYY",
    numberFormat: "space",
    businessCulture: {
      formalityLevel: "high",
      directness: "indirect",
      exampleTypes: ["tourism", "retail", "services", "traditional businesses"]
    }
  },
  "zh-CN": {
    code: "zh-CN",
    name: "Chinese (Simplified)",
    nativeName: "简体中文",
    region: "East Asia",
    rtl: false,
    currencySymbol: "¥",
    dateFormat: "YYYY/MM/DD",
    numberFormat: "comma",
    businessCulture: {
      formalityLevel: "high",
      directness: "indirect",
      exampleTypes: ["manufacturing", "e-commerce", "technology", "export"]
    }
  },
  "ja-JP": {
    code: "ja-JP",
    name: "Japanese",
    nativeName: "日本語",
    region: "East Asia",
    rtl: false,
    currencySymbol: "¥",
    dateFormat: "YYYY/MM/DD",
    numberFormat: "comma",
    businessCulture: {
      formalityLevel: "high",
      directness: "indirect",
      exampleTypes: ["manufacturing", "retail chains", "traditional businesses", "B2B services"]
    }
  },
  "ko-KR": {
    code: "ko-KR",
    name: "Korean",
    nativeName: "한국어",
    region: "East Asia",
    rtl: false,
    currencySymbol: "₩",
    dateFormat: "YYYY.MM.DD",
    numberFormat: "comma",
    businessCulture: {
      formalityLevel: "high",
      directness: "indirect",
      exampleTypes: ["technology", "manufacturing", "cosmetics", "entertainment"]
    }
  },
  "it-IT": {
    code: "it-IT",
    name: "Italian",
    nativeName: "Italiano",
    region: "Europe",
    rtl: false,
    currencySymbol: "€",
    dateFormat: "DD/MM/YYYY",
    numberFormat: "period",
    businessCulture: {
      formalityLevel: "high",
      directness: "indirect",
      exampleTypes: ["fashion", "food", "design", "family businesses"]
    }
  },
  "nl-NL": {
    code: "nl-NL",
    name: "Dutch",
    nativeName: "Nederlands",
    region: "Europe",
    rtl: false,
    currencySymbol: "€",
    dateFormat: "DD-MM-YYYY",
    numberFormat: "period",
    businessCulture: {
      formalityLevel: "medium",
      directness: "direct",
      exampleTypes: ["logistics", "agriculture", "technology", "trading"]
    }
  },
  "ar-SA": {
    code: "ar-SA",
    name: "Arabic",
    nativeName: "العربية",
    region: "Middle East",
    rtl: true,
    currencySymbol: "﷼",
    dateFormat: "DD/MM/YYYY",
    numberFormat: "comma",
    businessCulture: {
      formalityLevel: "high",
      directness: "indirect",
      exampleTypes: ["family enterprises", "real estate", "hospitality", "trading"]
    }
  },
  "hi-IN": {
    code: "hi-IN",
    name: "Hindi",
    nativeName: "हिन्दी",
    region: "South Asia",
    rtl: false,
    currencySymbol: "₹",
    dateFormat: "DD/MM/YYYY",
    numberFormat: "comma",
    businessCulture: {
      formalityLevel: "medium",
      directness: "indirect",
      exampleTypes: ["services", "technology", "retail", "manufacturing"]
    }
  },
  "ru-RU": {
    code: "ru-RU",
    name: "Russian",
    nativeName: "Русский",
    region: "Eastern Europe",
    rtl: false,
    currencySymbol: "₽",
    dateFormat: "DD.MM.YYYY",
    numberFormat: "space",
    businessCulture: {
      formalityLevel: "high",
      directness: "direct",
      exampleTypes: ["trading", "manufacturing", "retail", "services"]
    }
  },
  "tr-TR": {
    code: "tr-TR",
    name: "Turkish",
    nativeName: "Türkçe",
    region: "Middle East",
    rtl: false,
    currencySymbol: "₺",
    dateFormat: "DD.MM.YYYY",
    numberFormat: "period",
    businessCulture: {
      formalityLevel: "high",
      directness: "indirect",
      exampleTypes: ["manufacturing", "retail", "hospitality", "trading"]
    }
  },
  "pl-PL": {
    code: "pl-PL",
    name: "Polish",
    nativeName: "Polski",
    region: "Eastern Europe",
    rtl: false,
    currencySymbol: "zł",
    dateFormat: "DD.MM.YYYY",
    numberFormat: "space",
    businessCulture: {
      formalityLevel: "high",
      directness: "direct",
      exampleTypes: ["manufacturing", "IT", "retail", "services"]
    }
  },
  "sv-SE": {
    code: "sv-SE",
    name: "Swedish",
    nativeName: "Svenska",
    region: "Northern Europe",
    rtl: false,
    currencySymbol: "kr",
    dateFormat: "YYYY-MM-DD",
    numberFormat: "space",
    businessCulture: {
      formalityLevel: "low",
      directness: "direct",
      exampleTypes: ["technology", "design", "sustainability", "services"]
    }
  },
  "th-TH": {
    code: "th-TH",
    name: "Thai",
    nativeName: "ไทย",
    region: "Southeast Asia",
    rtl: false,
    currencySymbol: "฿",
    dateFormat: "DD/MM/YYYY",
    numberFormat: "comma",
    businessCulture: {
      formalityLevel: "high",
      directness: "indirect",
      exampleTypes: ["tourism", "hospitality", "retail", "food service"]
    }
  },
  "vi-VN": {
    code: "vi-VN",
    name: "Vietnamese",
    nativeName: "Tiếng Việt",
    region: "Southeast Asia",
    rtl: false,
    currencySymbol: "₫",
    dateFormat: "DD/MM/YYYY",
    numberFormat: "period",
    businessCulture: {
      formalityLevel: "high",
      directness: "indirect",
      exampleTypes: ["manufacturing", "retail", "services", "export"]
    }
  },
  "id-ID": {
    code: "id-ID",
    name: "Indonesian",
    nativeName: "Bahasa Indonesia",
    region: "Southeast Asia",
    rtl: false,
    currencySymbol: "Rp",
    dateFormat: "DD/MM/YYYY",
    numberFormat: "period",
    businessCulture: {
      formalityLevel: "medium",
      directness: "indirect",
      exampleTypes: ["retail", "services", "manufacturing", "hospitality"]
    }
  }
};

export const getLanguageConfig = (code: string): LanguageConfig => {
  return SUPPORTED_LANGUAGES[code] || SUPPORTED_LANGUAGES["en-US"];
};

export const getLanguageName = (code: string): string => {
  const config = getLanguageConfig(code);
  return config.nativeName || config.name;
};
