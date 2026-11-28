-- Unify · the focus timer gets music as well as sounds (the brief: "sounds, music, backgrounds")
-- A generated "calm keys" loop joins rain, waves and soft noise as a background choice.

alter table public.pomodoro_prefs drop constraint pomodoro_prefs_ambience_check;
alter table public.pomodoro_prefs add constraint pomodoro_prefs_ambience_check
  check (ambience in ('none', 'keys', 'rain', 'waves', 'brown'));
