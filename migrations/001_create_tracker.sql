create table if not exists tasks (
  id text primary key,
  week integer not null,
  title text not null,
  owner text not null,
  category text not null,
  status text not null default 'todo',
  updated_at timestamptz not null default now(),
  updated_by text
);

create table if not exists repairs (
  id text primary key,
  title text not null,
  owner text not null,
  gate text not null,
  materials text not null,
  status text not null default 'Open',
  notes text not null default '',
  updated_at timestamptz not null default now(),
  updated_by text
);

create table if not exists inventory (
  id text primary key,
  item text not null,
  decision text not null,
  timing text not null default '',
  notes text not null default '',
  updated_at timestamptz not null default now(),
  updated_by text
);

create table if not exists tracker_meta (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now(),
  updated_by text
);
