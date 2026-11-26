# BuildCraft — buildcraft.tech

Website, CMS and CRM for BuildCraft, the independent digital engineering studio of Jafry Mondol Deep.

- **Public site:** home, work (case studies with live preview), services, process, about, contact, the 24-hour redesign challenge, privacy.
- **Admin (`/admin`):** authenticated CMS + CRM on Supabase — content, portfolio, services, process, FAQs, testimonials, media, SEO and redirects; leads, pipeline, clients, client projects, tasks, invoices and payments; the 24-hour challenge workflow with a server-timed countdown; activity log.

Built with TanStack Start (React 19, SSR), Tailwind 4, framer-motion and Supabase. Connected to [Lovable](https://lovable.dev/projects/eb97894f-3100-4291-b85c-3216aee05691).

## Quick start

```sh
bun install
bun run dev
```

Setup, environment variables, migrations, the security model, local verification stack and deployment are documented in **[docs/SETUP.md](docs/SETUP.md)**. The pre-redesign audit is in [docs/AUDIT.md](docs/AUDIT.md).
