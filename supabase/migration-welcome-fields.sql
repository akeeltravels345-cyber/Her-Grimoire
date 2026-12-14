-- Welcome ritual intake fields (run in the Supabase SQL editor).
-- first_name is for you, not shown publicly; practices + experience are the
-- data foundation for the app reveal later.
alter table profiles add column if not exists first_name text not null default '';
alter table profiles add column if not exists practices text[] not null default '{}';
alter table profiles add column if not exists experience text not null default '';
