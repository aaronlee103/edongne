-- Scheduled publishing runs inside the database, so no HTTP endpoint or secret is exposed.
create extension if not exists pg_cron;
select cron.schedule('newsroom-publish-due','* * * * *','select public.newsroom_publish_due()');
select cron.schedule('newsroom-cleanup','17 8 * * *',$$delete from cron.job_run_details where end_time<now()-interval '3 days'; delete from public.article_oauth_codes where expires_at<now()-interval '1 day'$$);
