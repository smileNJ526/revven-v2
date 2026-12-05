interface CulturalContext {
  businessStyle: string;
  exampleCompanies: string;
  measurements: string;
  culturalValues: string;
  avoidances: string;
}

export const getCulturalContext = (languageCode: string, industry: string): CulturalContext => {
  const culturalNuances: Record<string, CulturalContext> = {
    "ja-JP": {
      businessStyle: "Use formal Japanese business language (keigo). Emphasize group harmony (wa), long-term relationships, and respect for hierarchy. Examples should reference established Japanese companies and traditional business practices.",
      exampleCompanies: "Toyota, Uniqlo, Rakuten, local family-owned businesses",
      measurements: "Use metric system, Japanese fiscal year (April-March)",
      culturalValues: "Emphasize quality (品質), continuous improvement (kaizen), customer service (omotenashi)",
      avoidances: "Avoid aggressive sales language, individual success stories over team success, Western-only examples"
    },
    "ar-SA": {
      businessStyle: "Use formal Arabic with Islamic business principles. Emphasize trust (amanah), relationships, family values, and community benefit. Examples should reflect Middle Eastern business culture.",
      exampleCompanies: "Saudi Aramco, Emirates, local family businesses, trading companies",
      measurements: "Use metric system, Islamic calendar awareness",
      culturalValues: "Emphasize trust, hospitality, long-term partnerships, halal business practices",
      avoidances: "Avoid interest-based financial examples, alcohol/gambling references, overly Western cultural references"
    },
    "es-MX": {
      businessStyle: "Use Latin American Spanish with warm, relationship-focused tone. Emphasize personal connections, family business values, and community impact.",
      exampleCompanies: "CEMEX, Grupo Bimbo, local family businesses, franchises",
      measurements: "Use metric system",
      culturalValues: "Emphasize family, community, personal relationships (personalismo), trust (confianza)",
      avoidances: "Avoid overly formal Castilian Spanish, Spain-specific references, ignoring local market conditions"
    },
    "es-ES": {
      businessStyle: "Use formal Castilian Spanish. Emphasize professionalism, quality, and European business standards.",
      exampleCompanies: "Inditex (Zara), Telefónica, local businesses",
      measurements: "Use metric system",
      culturalValues: "Emphasize quality, tradition, family business heritage, European standards",
      avoidances: "Avoid Latin American colloquialisms, overly casual language"
    },
    "de-DE": {
      businessStyle: "Use formal German (Sie form). Emphasize precision, quality, engineering excellence, and systematic approaches.",
      exampleCompanies: "Mittelstand companies, Mercedes-Benz, SAP, local manufacturing",
      measurements: "Use metric system, 24-hour time",
      culturalValues: "Emphasize quality (Qualität), precision, thoroughness (Gründlichkeit), efficiency",
      avoidances: "Avoid casual language, unsubstantiated claims, incomplete information"
    },
    "fr-FR": {
      businessStyle: "Use formal French (vous form). Emphasize elegance, quality, sophistication, and attention to detail.",
      exampleCompanies: "LVMH, L'Oréal, local artisan businesses",
      measurements: "Use metric system",
      culturalValues: "Emphasize quality, tradition, elegance (raffinement), savoir-faire",
      avoidances: "Avoid Quebec French expressions, overly direct language, poor quality references"
    },
    "pt-BR": {
      businessStyle: "Use Brazilian Portuguese with warm, friendly tone. Emphasize relationships, innovation, and entrepreneurial spirit.",
      exampleCompanies: "Magazine Luiza, Nubank, local businesses",
      measurements: "Use metric system",
      culturalValues: "Emphasize innovation, warmth (calor humano), personal relationships, flexibility (jeitinho)",
      avoidances: "Avoid European Portuguese formality, ignoring Brazilian market uniqueness"
    },
    "zh-CN": {
      businessStyle: "Use simplified Chinese with business formality. Emphasize long-term relationships (guanxi), face (mianzi), and collective success.",
      exampleCompanies: "Alibaba, Tencent, local manufacturing businesses",
      measurements: "Use metric system",
      culturalValues: "Emphasize harmony, respect for hierarchy, long-term thinking, collective success",
      avoidances: "Avoid direct confrontation, individual over collective, ignoring hierarchy"
    },
    "ko-KR": {
      businessStyle: "Use formal Korean with appropriate honorifics. Emphasize hierarchy, hard work (ppalli ppalli culture), and technological innovation.",
      exampleCompanies: "Samsung, Hyundai, local businesses",
      measurements: "Use metric system",
      culturalValues: "Emphasize respect for seniority, hard work, innovation, quality",
      avoidances: "Avoid casual language with superiors, ignoring hierarchy, Japanese colonial references"
    },
    "it-IT": {
      businessStyle: "Use formal Italian (Lei form). Emphasize style, quality, tradition, and personal relationships.",
      exampleCompanies: "Ferrari, Gucci, local family businesses",
      measurements: "Use metric system",
      culturalValues: "Emphasize style (stile), quality, tradition, family business heritage (fatto in casa)",
      avoidances: "Avoid fast-food culture references, poor quality, ignoring aesthetics"
    },
    "nl-NL": {
      businessStyle: "Use direct, practical Dutch. Emphasize efficiency, practicality, and straightforward communication.",
      exampleCompanies: "Philips, ING, local businesses",
      measurements: "Use metric system",
      culturalValues: "Emphasize efficiency, practicality, directness, consensus (poldermodel)",
      avoidances: "Avoid excessive formality, vague communication, time-wasting"
    },
    "hi-IN": {
      businessStyle: "Use respectful Hindi with appropriate honorifics. Emphasize relationships, family values, and value for money.",
      exampleCompanies: "Tata Group, Reliance, local businesses",
      measurements: "Use metric system and local units where appropriate",
      culturalValues: "Emphasize respect for elders, family values, jugaad (innovative solutions), value",
      avoidances: "Avoid religious insensitivity, ignoring caste considerations in examples"
    },
    "ru-RU": {
      businessStyle: "Use formal Russian. Emphasize personal relationships, trust building, and long-term partnerships.",
      exampleCompanies: "Yandex, Sberbank, local businesses",
      measurements: "Use metric system",
      culturalValues: "Emphasize trust, personal connections, thoroughness, resilience",
      avoidances: "Avoid overly optimistic promises, shallow relationships, Western superiority tone"
    },
    "tr-TR": {
      businessStyle: "Use respectful Turkish. Emphasize hospitality, family values, and personal relationships.",
      exampleCompanies: "Koç Holding, local family businesses",
      measurements: "Use metric system",
      culturalValues: "Emphasize hospitality (misafirperverlik), family, personal trust, tradition",
      avoidances: "Avoid overly direct criticism, ignoring social niceties"
    }
  };

  return culturalNuances[languageCode] || {
    businessStyle: "Use clear, professional language appropriate for the target market.",
    exampleCompanies: "Leading companies in the industry",
    measurements: "Use appropriate local measurements",
    culturalValues: "Emphasize quality, customer service, and business growth",
    avoidances: "Avoid culturally insensitive content"
  };
};

export const getLanguageName = (languageCode: string): string => {
  const languageNames: Record<string, string> = {
    "en-US": "American English",
    "en-GB": "British English",
    "es-ES": "Spanish (Spain)",
    "es-MX": "Spanish (Mexico/Latin America)",
    "fr-FR": "French",
    "fr-CA": "Canadian French",
    "de-DE": "German",
    "pt-BR": "Brazilian Portuguese",
    "pt-PT": "European Portuguese",
    "zh-CN": "Simplified Chinese",
    "ja-JP": "Japanese",
    "ko-KR": "Korean",
    "it-IT": "Italian",
    "nl-NL": "Dutch",
    "ar-SA": "Arabic",
    "hi-IN": "Hindi",
    "ru-RU": "Russian",
    "tr-TR": "Turkish",
    "pl-PL": "Polish",
    "sv-SE": "Swedish",
    "th-TH": "Thai",
    "vi-VN": "Vietnamese",
    "id-ID": "Indonesian"
  };
  
  return languageNames[languageCode] || "English";
};
