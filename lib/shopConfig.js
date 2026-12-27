// Edit shop details, prices and hours here. Prices must also match supabase/schema.sql (the database is the source of truth).
export const SHOP = {
  name: "G-Cutz Saloon",
  address: "220 N Broad Street, Lansdale, PA",
  phone: "(555) 555-5555",          // PLACEHOLDER
  email: "info@yourdomain.com",     // PLACEHOLDER
  timezone: "America/New_York",
  openHour: 10,
  closeHour: 18,
  closedDays: [0],                  // 0 = Sunday
};

export const PLANS = {
  hourly:   { label: "Hourly (1 to 3 hrs)", hours: 1, price: 12 },
  half_day: { label: "Half day (4 hrs)",    hours: 4, price: 40 },
  full_day: { label: "Full day (8 hrs)",    hours: 8, price: 70 },
  weekly:   { label: "Weekly (7 days)",     price: 220 },
  monthly:  { label: "Monthly (1 month)",   price: 800 },
};
export const CHAIR_COUNT = 9;
