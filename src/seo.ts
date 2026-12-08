/**
 * schema.org data shared across pages (rendered as JSON-LD by Layout).
 * Helps search engines connect the studio, its site and its apps.
 */
import { RHYMATE_APP_STORE_URL } from "./components/Rhymate/links";

const SITE = "https://digitowly.com";

export const organization = {
  "@type": "Organization",
  "@id": `${SITE}/#organization`,
  name: "digitowly",
  url: SITE,
  logo: `${SITE}/apple-touch-icon.png`,
  email: "info@digitowly.com",
  description:
    "A small independent studio building calm, fast and accessible websites and apps.",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Köln",
    addressCountry: "DE",
  },
  sameAs: ["https://github.com/digitowly"],
};

export const website = {
  "@type": "WebSite",
  "@id": `${SITE}/#website`,
  url: SITE,
  name: "digitowly",
  inLanguage: "en",
  publisher: { "@id": `${SITE}/#organization` },
};

export const rhymateApp = {
  "@type": "MobileApplication",
  "@id": `${SITE}/rhymate#app`,
  name: "Rhymate",
  url: `${SITE}/rhymate`,
  description:
    "A songwriting app for lyrics, chords and finding a rhyme. It opens right where you left off.",
  applicationCategory: "MusicApplication",
  operatingSystem: "iOS, iPadOS, macOS",
  installUrl: RHYMATE_APP_STORE_URL || undefined,
  image: `${SITE}/og/rhymate.jpg`,
  publisher: { "@id": `${SITE}/#organization` },
};

export const skauzApp = {
  "@type": "WebApplication",
  "@id": `${SITE}/skauz#app`,
  name: "Skauz",
  url: `${SITE}/skauz`,
  description:
    "A map of the wildlife around you: see what's been spotted nearby, look up species and log your own sightings, privately by default.",
  applicationCategory: "ReferenceApplication",
  operatingSystem: "Web",
  browserRequirements: "Requires JavaScript",
  image: `${SITE}/og/skauz.jpg`,
  publisher: { "@id": `${SITE}/#organization` },
};
