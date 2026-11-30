-- BuildCraft — ZenRows scraping provider for the AI Lead Intelligence module.
-- Adds a "web_scraping" routing task: when a website blocks our direct audit fetch
-- (bot protection, 403/429/503, challenge pages), the page is fetched through ZenRows instead.
-- API keys are added from the admin panel and stored encrypted in li_api_key_secrets
-- (service role only), like every other provider key. Runs after 20261129100000_lead_intelligence.sql.

alter table public.li_task_routing drop constraint if exists li_task_routing_task_check;
alter table public.li_task_routing add constraint li_task_routing_task_check
  check (task in ('discovery', 'website_analysis', 'contact_research', 'email_verification',
    'qualification', 'personalization', 'performance', 'web_scraping'));

insert into public.li_providers (id, name, capabilities, supported, support_note, priority, settings) values
  ('zenrows', 'ZenRows Universal Scraper API', '{web_scraping}', true,
   'Fallback fetcher for websites that block direct requests. Uses api.zenrows.com/v1 with the key from app.zenrows.com. JS rendering and premium proxies are optional per key and cost more credits.', 20,
   '{"js_render": "false", "premium_proxy": "false"}')
on conflict (id) do nothing;

insert into public.li_task_routing (task, provider_order) values
  ('web_scraping', '{zenrows}')
on conflict (task) do nothing;
