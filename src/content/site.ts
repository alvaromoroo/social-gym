import type { Site } from "@/types/content";

/**
 * Business facts, single source of truth. Values here must match the Google
 * Business Profile character for character (§8.8).
 *
 * Empty strings are unresolved client questions (§20), not oversights — a
 * plausible-looking placeholder ends up in production structured data.
 */
export const site = {
  name: "Social Gym",
  // The label Google Search shows above the URL. Written like the wordmark;
  // `name` above has to match the Business Profile exactly, so it stays as is.
  websiteName: "SOCIAL GYM",
  websiteAlternateNames: ["Social Gym", "Social Gym Calahorra"],
  legalName: "PUMP GYM S.L.",
  nif: "B72749559",
  tagline: "Mambo, eat & repeat",
  foundingYear: 2022,
  url: process.env.NEXT_PUBLIC_SITE_URL, // socialgym.club, registered via Hostinger
  phone: "+34941051433",
  phoneDisplay: "941 05 14 33",
  // TODO: confirm — same number on WhatsApp Business? Full international
  // number without the `+`, e.g. `34941051433`; empty drops the affordance
  // rather than faking it (§6.6).
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "34941051433",
  email: "info@socialgym.club",
  address: {
    street: "C. Viacampo, 12 bis",
    locality: "Calahorra",
    region: "La Rioja",
    postalCode: "26500",
    country: "ES",
    countryLabel: "España",
    lat: 42.309606,
    lng: -1.9585302,
  },
  googlePlaceId: "ChIJh0UpYs6PWg0R5vxEOrI1YZw",
  // Display only — never emitted as aggregateRating (hard rule 7).
  reviews: { rating: 4.9, count: 102, source: "Google" },
  socials: { instagram: "https://instagram.com/socialgym.es" },
  // TODO: confirm — exact store URLs
  app: {
    provider: "Virtuagym",
    appStore: "https://apps.apple.com/es/app/social-gym/id6759244895",
    googlePlay:
      "https://play.google.com/store/apps/details?id=digifit.android.virtuagym.pro.socialgym2&pcampaignid=web_share",
    // Bare store glyphs, not the official "Download on the App Store" /
    // "Get it on Google Play" lockups — so they sit beside our own label
    // rather than replacing it. Empty renders the label alone.
    icon: {
      appStore: "/badges/app-store.svg",
      googlePlay: "/badges/google-play.svg",
    },
  },
  virtuagym: {
    shopEmbedUrl:
      "https://socialgym.virtuagym.com/webshop/?club=di9xYmQzNTNZT0Q4UEZMRXRnM0dadz09&embedded=1",
    productEmbedBase:
      "https://socialgym.virtuagym.com/webshop/product?club=di9xYmQzNTNZT0Q4UEZMRXRnM0dadz09&embedded=1&id=",
    shopUrl: "", // TODO: confirm — hosted shop URL, the cookie-rejected fallback
  },
  areaServed: [
    "Calahorra",
    "Rincón de Soto",
    "Autol",
    "Aldeanueva de Ebro",
    "Alfaro",
    "Pradejón",
    "Arnedo",
  ],
} as const satisfies Site;
