# Ember & Oath
Fantasy RPG fitness web app for iPhone. Plan: docs/HANDOFF.md. Numbers: content/game-data.json.

## Working rules
- One milestone at a time. Stop for the owner's phone check before the next.
- The owner does not code. Use plain English and short summaries.
- Run type checks and all tests before saying anything is done. Report failures honestly.
- Never put game numbers in code. Read them from game-data.json.
- Ask before changing safety rules, injury tags, save format or scope.
- Record decisions in docs/DECISIONS.md, one line each.

## Code style
- Start each file with a short note: what it does and how it fits in.
- Comment each function with what it does, how, and why when it is not obvious.
- Keep files small and focused. Prefer clear names over clever code. Remove unused code.

## Never
- Unlock exercises with XP, shame the player, or remove earned rewards.
- Copy names, art, text or music from existing games.
- Send player data off the phone.

## Public repository
- Everything committed here is public forever. Never commit names, email addresses, keys, tokens, `.env` files, player backups or paths from the owner's computer.
- Commit only with a GitHub no-reply email address.
- `npm run check:privacy` runs before each commit and before each publish. Fix what it finds; never skip it.
- The app has no server, accounts, analytics or keys. Ask the owner before adding anything that contacts another site.

## Commands
- `npm run verify` runs everything: privacy scan, types, rule tests, build and phone-size screen tests.
- `npm run dev` starts the app on this computer.
