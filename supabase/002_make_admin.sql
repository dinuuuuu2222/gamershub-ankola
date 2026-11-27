-- Run AFTER you have registered on the site with the owner email. Replace the email, then run.
update public.profiles set role = 'admin' where email = 'owner@example.com';
