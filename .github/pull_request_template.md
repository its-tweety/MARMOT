## Summary
- What changed and why?

## Scope
- [ ] Core / Layout / Auth
- [ ] MineColonies module
- [ ] Server Modlist module
- [ ] AI Context / Chat
- [ ] Docs / Tooling

## Verification
- [ ] `npm run typecheck` passed
- [ ] `npm run lint` passed
- [ ] `npm test` passed
- [ ] `npm run build` passed (if routes/config changed)
- [ ] Both `LocalJsonDataStore` and `SupabaseDataStore` updated (if storage changed)
- [ ] New Supabase SQL migrations include explicit `GRANT` + RLS policies (if DB changed)
