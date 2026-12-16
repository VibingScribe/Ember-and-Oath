# Milestone 1 draft: warm-up, cooldown and missing rules

**Status: draft for the owner to approve. Nothing here is in the app yet.** Like the exercises, these moves and tags are cautious design choices that no trainer or physical therapist has reviewed.

## Warm-up and cooldown

Moves are in `content/drafts/warmup-cooldown.json`: 12 warm-up and 6 cooldown moves, 30 seconds each, all standing or seated with no gear. They use the same injury tags as exercises, so one switch affects everything.

1. **Before a session** the app asks, "Anything sore or hurting today?" with **No** or a list of body areas. Choosing an area turns on that injury switch and rebuilds today's quest.
2. **Warm-up** (strength days) uses the first 6 suitable moves in order. If fewer are suitable, they repeat to fill the 3 minutes.
3. **This hurts** is on every warm-up and cooldown move. It stops the move, switches it off, asks about an injury switch, then rebuilds the rest of the session.
4. **Cooldown** uses the first 4 suitable moves, then asks, "Did anything hurt?"
5. Switches stay on until the player turns them off in Settings. Pain reports never cost rewards.

## When there is nothing to swap to

| Situation | Message | What happens |
|---|---|---|
| Injury or limit hides a whole muscle group | "Today is a day of rest for your shoulder. Let it recover." | That slot goes to Mobility; the session continues |
| Injury or limits leave no training | "Today is a day of rest while your hip recovers." | Recovery quest offered; Away mode suggested |
| Already trained today | "Today's training is done. Rest is how you get stronger." | Extra training can still be logged |
| Missing gear is the reason | "No other exercise fits the gear you have." | Current exercise stays; never described as an injury |

If an injury and recovery both apply, the injury message is shown.

## Short quests

- A short quest counts as the type of exercise completed: strength, endurance or mobility.
- The week's list (for example S, E, S) crosses off the first entry of that type. The next quest is the first entry left.
- A strength short quest counts as a strength day, so strength is not planned the next day.
- A mobility short quest counts toward the weekly goal but crosses nothing off.

## Rules to add to game-data.json

| Rule | Value | Source |
|---|---|---|
| Most strength exercises in a session | 4 | Handoff |
| Short quest length | 5 minutes | Handoff |
| Interval round length | 3 minutes | Handoff |
| Spare minutes needed for Mobility / Endurance | 5 / 10 | Handoff |
| Trials per branch per day | 1 | Handoff |
| Quiet days before the welcome-back greeting | 7 | Handoff |
| Backup reminder | every 4 weeks | Handoff |
| Weekly activity guideline shown | 150 minutes | Handoff |
| Character levels per perk | 5 | Handoff |
| Order for spare time | Endurance if its target fits, then Mobility | **New** |
| Moves in warm-up / cooldown | 6 / 4 | **New** |

## Star map and Watchtower (Milestones 2 and 5)

- The whole star map is always visible. Skills stay locked until the skill before them is mastered, never by XP or Embers.
- Suggested Watchtower effect: light the routes on the map, showing how far along each path the player is and what is left.

## Questions for the owner

1. Should **Lowering-only push-up** get a Knee tag? Its instructions use the knees to get up. Push level 4 stays reachable through the regular push-up.
2. When one muscle group has no safe exercise, should only that group rest (recommended), or the whole day?
3. Does the Watchtower suggestion match what you pictured?
