CREATE TABLE public_profile_links (
  account_id TEXT PRIMARY KEY NOT NULL,
  slug TEXT NOT NULL UNIQUE
);
