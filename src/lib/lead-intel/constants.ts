/**
 * Shared constants for the AI Lead Intelligence module. Safe for the browser bundle:
 * no secrets, no server imports.
 */

export interface IndustryDef {
  id: string;
  label: string;
  /** OpenStreetMap tag filters (key=value). Any match counts. */
  osm: string[];
  /** Search phrase used for Google Maps / Places text search. */
  query: string;
  /** Whether customers typically expect online booking or enquiry. */
  expectsBooking: boolean;
}

export const INDUSTRIES: IndustryDef[] = [
  {
    id: "restaurant",
    label: "Independent restaurants",
    osm: ["amenity=restaurant"],
    query: "independent restaurant",
    expectsBooking: true,
  },
  {
    id: "cafe",
    label: "Cafes and coffee shops",
    osm: ["amenity=cafe"],
    query: "cafe coffee shop",
    expectsBooking: false,
  },
  {
    id: "boutique_hotel",
    label: "Boutique hotels",
    osm: ["tourism=hotel"],
    query: "boutique hotel",
    expectsBooking: true,
  },
  {
    id: "guesthouse",
    label: "Guesthouses and B&Bs",
    osm: ["tourism=guest_house"],
    query: "guesthouse bed and breakfast",
    expectsBooking: true,
  },
  {
    id: "dentist",
    label: "Dentists and dental clinics",
    osm: ["amenity=dentist", "healthcare=dentist"],
    query: "dentist dental clinic",
    expectsBooking: true,
  },
  {
    id: "clinic",
    label: "Medical clinics",
    osm: ["amenity=clinic", "amenity=doctors"],
    query: "private medical clinic",
    expectsBooking: true,
  },
  {
    id: "hair_salon",
    label: "Hair salons",
    osm: ["shop=hairdresser"],
    query: "hair salon",
    expectsBooking: true,
  },
  {
    id: "barbershop",
    label: "Barbershops",
    osm: ["shop=hairdresser&hairdresser=barber", "shop=barber"],
    query: "barbershop",
    expectsBooking: true,
  },
  {
    id: "wedding_venue",
    label: "Wedding venues",
    osm: ["amenity=events_venue"],
    query: "wedding venue",
    expectsBooking: true,
  },
  {
    id: "photographer",
    label: "Photographers",
    osm: ["craft=photographer", "shop=photo"],
    query: "photographer studio",
    expectsBooking: true,
  },
  {
    id: "fitness_studio",
    label: "Fitness studios",
    osm: ["leisure=fitness_centre", "leisure=sports_centre"],
    query: "fitness studio yoga pilates",
    expectsBooking: true,
  },
  {
    id: "florist",
    label: "Florists",
    osm: ["shop=florist"],
    query: "florist flower shop",
    expectsBooking: false,
  },
  {
    id: "tour_operator",
    label: "Tour operators",
    osm: ["office=travel_agent", "shop=travel_agency", "tourism=information"],
    query: "local tour operator",
    expectsBooking: true,
  },
  {
    id: "retail",
    label: "Independent retail shops",
    osm: ["shop=boutique", "shop=gift", "shop=books", "shop=clothes"],
    query: "independent shop boutique",
    expectsBooking: false,
  },
  {
    id: "car_repair",
    label: "Car repair businesses",
    osm: ["shop=car_repair"],
    query: "car repair garage",
    expectsBooking: true,
  },
  {
    id: "other_local",
    label: "Other independent local businesses",
    osm: ["craft=*"],
    query: "local business",
    expectsBooking: false,
  },
];

export const industryById = (id: string) => INDUSTRIES.find((i) => i.id === id);

export interface CountryDef {
  code: string;
  name: string;
  europe: boolean;
  cities: string[];
}

/** Default city suggestions used when a search names a country but no city. */
export const COUNTRIES: CountryDef[] = [
  {
    code: "AT",
    name: "Austria",
    europe: true,
    cities: ["Vienna", "Graz", "Salzburg", "Innsbruck"],
  },
  { code: "BE", name: "Belgium", europe: true, cities: ["Brussels", "Antwerp", "Ghent", "Bruges"] },
  { code: "BG", name: "Bulgaria", europe: true, cities: ["Sofia", "Plovdiv", "Varna"] },
  { code: "HR", name: "Croatia", europe: true, cities: ["Zagreb", "Split", "Dubrovnik"] },
  { code: "CY", name: "Cyprus", europe: true, cities: ["Nicosia", "Limassol", "Paphos"] },
  { code: "CZ", name: "Czechia", europe: true, cities: ["Prague", "Brno"] },
  { code: "DK", name: "Denmark", europe: true, cities: ["Copenhagen", "Aarhus", "Odense"] },
  { code: "EE", name: "Estonia", europe: true, cities: ["Tallinn", "Tartu"] },
  { code: "FI", name: "Finland", europe: true, cities: ["Helsinki", "Tampere", "Turku"] },
  { code: "FR", name: "France", europe: true, cities: ["Paris", "Lyon", "Bordeaux", "Nice"] },
  { code: "DE", name: "Germany", europe: true, cities: ["Berlin", "Hamburg", "Munich", "Cologne"] },
  { code: "GR", name: "Greece", europe: true, cities: ["Athens", "Thessaloniki", "Heraklion"] },
  { code: "HU", name: "Hungary", europe: true, cities: ["Budapest", "Debrecen"] },
  { code: "IS", name: "Iceland", europe: true, cities: ["Reykjavík"] },
  { code: "IE", name: "Ireland", europe: true, cities: ["Dublin", "Cork", "Galway", "Limerick"] },
  { code: "IT", name: "Italy", europe: true, cities: ["Rome", "Milan", "Florence", "Bologna"] },
  { code: "LV", name: "Latvia", europe: true, cities: ["Riga"] },
  { code: "LI", name: "Liechtenstein", europe: true, cities: ["Vaduz"] },
  { code: "LT", name: "Lithuania", europe: true, cities: ["Vilnius", "Kaunas"] },
  { code: "LU", name: "Luxembourg", europe: true, cities: ["Luxembourg"] },
  { code: "MT", name: "Malta", europe: true, cities: ["Valletta", "Sliema"] },
  {
    code: "NL",
    name: "Netherlands",
    europe: true,
    cities: ["Amsterdam", "Rotterdam", "Utrecht", "The Hague"],
  },
  { code: "NO", name: "Norway", europe: true, cities: ["Oslo", "Bergen", "Trondheim"] },
  { code: "PL", name: "Poland", europe: true, cities: ["Warsaw", "Kraków", "Wrocław", "Gdańsk"] },
  { code: "PT", name: "Portugal", europe: true, cities: ["Lisbon", "Porto", "Faro", "Braga"] },
  { code: "RO", name: "Romania", europe: true, cities: ["Bucharest", "Cluj-Napoca"] },
  { code: "SK", name: "Slovakia", europe: true, cities: ["Bratislava", "Košice"] },
  { code: "SI", name: "Slovenia", europe: true, cities: ["Ljubljana", "Maribor"] },
  {
    code: "ES",
    name: "Spain",
    europe: true,
    cities: ["Madrid", "Barcelona", "Valencia", "Seville"],
  },
  { code: "SE", name: "Sweden", europe: true, cities: ["Stockholm", "Gothenburg", "Malmö"] },
  {
    code: "CH",
    name: "Switzerland",
    europe: true,
    cities: ["Zurich", "Geneva", "Basel", "Lausanne"],
  },
  {
    code: "GB",
    name: "United Kingdom",
    europe: true,
    cities: ["London", "Manchester", "Edinburgh", "Bristol"],
  },
  { code: "US", name: "United States", europe: false, cities: ["New York", "Austin", "Chicago"] },
  { code: "CA", name: "Canada", europe: false, cities: ["Toronto", "Vancouver", "Montreal"] },
  { code: "AU", name: "Australia", europe: false, cities: ["Sydney", "Melbourne", "Brisbane"] },
];

export const countryByCode = (code: string) => COUNTRIES.find((c) => c.code === code.toUpperCase());
export const isEuropean = (code: string) => countryByCode(code)?.europe ?? false;

export const WEBSITE_STATUS_LABEL: Record<string, string> = {
  unknown: "Not inspected",
  none: "No website listed",
  free_subdomain: "Free subdomain",
  http_only: "HTTP only",
  broken: "Broken",
  outdated: "Outdated",
  needs_improvement: "Needs improvement",
  good: "Good",
};

export const WEBSITE_PROBLEMS = [
  { id: "none", label: "No independent website" },
  { id: "free_subdomain", label: "Free subdomain (Wix, Weebly, Jimdo, Google Sites…)" },
  { id: "http_only", label: "HTTP only" },
  { id: "broken", label: "Broken website" },
  { id: "outdated", label: "Outdated website" },
  { id: "needs_improvement", label: "Needs improvement (mobile, booking, performance)" },
] as const;

export const LEAD_STATUS_LABEL: Record<string, string> = {
  discovered: "Discovered",
  verifying: "Verifying",
  verified: "Verified",
  qualified: "Qualified",
  rejected: "Rejected",
  excluded: "Excluded",
};

export const OUTREACH_STATUS_LABEL: Record<string, string> = {
  none: "Not contacted",
  drafted: "Drafted",
  contacted: "Contacted",
  replied: "Replied",
  interested: "Interested",
  meeting: "Meeting",
  not_interested: "Not interested",
  converted: "Converted",
  unsubscribed: "Unsubscribed",
  bounced: "Bounced",
};

export const TASKS = [
  { id: "discovery", label: "Business discovery" },
  { id: "contact_research", label: "Contact research" },
  { id: "website_analysis", label: "Website analysis" },
  { id: "performance", label: "Performance measurement (Lighthouse)" },
  { id: "web_scraping", label: "Blocked-site fetching (scraping API)" },
  { id: "qualification", label: "Lead qualification" },
  { id: "personalization", label: "Email personalisation" },
  { id: "email_verification", label: "Email verification" },
] as const;

export type TaskId = (typeof TASKS)[number]["id"];

export const scoreCategory = (score: number | null | undefined) => {
  if (score === null || score === undefined) return { label: "Unscored", tone: "muted" as const };
  if (score >= 90) return { label: "Excellent opportunity", tone: "lime" as const };
  if (score >= 75) return { label: "High potential", tone: "info" as const };
  if (score >= 60) return { label: "Moderate potential", tone: "warn" as const };
  return { label: "Weak lead", tone: "muted" as const };
};
