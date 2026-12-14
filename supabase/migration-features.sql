-- Circle feature build: realtime + badges (run in the Supabase SQL editor).

-- 1) Realtime: broadcast changes so feeds update without refreshing.
alter publication supabase_realtime add table posts;
alter publication supabase_realtime add table comments;
alter publication supabase_realtime add table candles;
alter publication supabase_realtime add table challenges;
alter publication supabase_realtime add table events;
alter publication supabase_realtime add table challenge_members;
alter publication supabase_realtime add table event_rsvps;

-- 2) First Flame: awarded automatically on a member's first post.
create or replace function award_first_flame()
returns trigger language plpgsql security definer as $$
begin
  insert into badges (user_id, badge) values (new.author_id, 'first_flame')
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists posts_first_flame on posts;
create trigger posts_first_flame
  after insert on posts
  for each row execute function award_first_flame();
