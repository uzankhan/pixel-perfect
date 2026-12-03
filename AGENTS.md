<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Game architecture
- Keep traversal, collisions and challenge rules in `src/game/sim` without React/Three imports; a WorldQuery ray boundary allows the same fixed-step pendulum rules to use actual streamed mesh collisions or training boxes.
- Keep one R3F Canvas and one frame stepper in `GameScene`; per-frame state belongs to the simulation and refs, while the HUD receives throttled snapshots.
- Mount the game at `/` with `ssr: false`; browser rendering and audio must not execute during SSR.
- Use global CSS semantic tokens for the HUD and `src/game/palette.ts` for Three material colors; Three's Color parser needs supported rendering color notation.
- Normalize the CC0 GLB once in `Hero` and animate its cloned skeleton; the asset pointer is the only served model reference.
- Dev-only `window.__game` exposes `state`, `start(mission)`, `sim(seconds)`, `warp(x,y,z)` and audio meters for deterministic checks; the canvas parent signals `data-scene-ready` after the real model renders.
- Stream Google tiles in `KarachiTiles` with the public browser key, retained attribution and local Draco decoder; never export the mesh or pretend coverage is verified. Training mode (`?world=practice`) is explicitly fictional, not a Google test mock.
- Start gameplay only after the city is ready or the player explicitly selects training mode, so missing geographic coverage does not put the hero into an empty scene.
