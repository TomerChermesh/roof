-- The house card: Wi-Fi, address and access, contacts, account numbers, appliances.
-- The Wi-Fi password and the gate code are stored encrypted (AES-GCM, like Google tokens).
CREATE TABLE house_info (
  household_id TEXT PRIMARY KEY REFERENCES households(id) ON DELETE CASCADE,
  wifi_name TEXT,
  wifi_password_enc TEXT,
  address TEXT,
  gate_code_enc TEXT,
  parking TEXT,
  notes TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE house_contacts (
  id TEXT PRIMARY KEY,
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'other',
  name TEXT NOT NULL,
  phone TEXT,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX house_contacts_household ON house_contacts(household_id);

CREATE TABLE house_numbers (
  id TEXT PRIMARY KEY,
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  value TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX house_numbers_household ON house_numbers(household_id);

CREATE TABLE house_appliances (
  id TEXT PRIMARY KEY,
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  model TEXT,
  bought_on TEXT,
  warranty_until TEXT,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX house_appliances_household ON house_appliances(household_id);
