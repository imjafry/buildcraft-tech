<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Application architecture
- Keep studio content in typed modules under src/data and reusable presentation under src/components/studio; routes own page metadata so future data integration does not require rewriting presentation.
- Deliver the user brief in approval-gated stages and keep frontend independent of backend integrations until explicitly requested.
- Use global semantic design tokens and studio button variants for all studio visual styling to preserve one coherent theme.
