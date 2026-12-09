-- Cleats are no longer a tracked component (removed from the defaults, the
-- groups and the add dialogs on 2026-12-07). Delete the rows that remain so
-- they stop showing up in the catch-all group and stop raising wear emails.
-- Cascades to component_mounts and notification_log.
delete from public.components where type = 'cleats';

-- Nobody needs a "user deleted this default" marker for a type that is no
-- longer a default.
update public.bikes
set deleted_defaults = array_remove(deleted_defaults, 'cleats')
where 'cleats' = any(deleted_defaults);
