-- In-app account deletion (required by Apple App Store guideline 5.1.1(v)).
-- Lets a signed-in user permanently delete their OWN account and everything
-- tied to it. Run once in the Supabase SQL editor (project ytflldwrljslndfkzegd).
--
-- Deleting the auth.users row cascades to profiles (and through profiles to
-- posts, comments, candles, memberships, RSVPs) and to support_tickets.
-- practice_data has no foreign key, so it is removed explicitly.

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not signed in';
  end if;

  delete from public.practice_data where user_id = uid;

  -- Shared content this user created keeps existing without an owner.
  update public.challenges set created_by = null where created_by = uid;
  update public.events     set created_by = null where created_by = uid;

  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
