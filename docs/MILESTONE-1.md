# Milestone 1: warm-up, cooldown and added rules

**Status: built, and waiting for the owner's phone check.** Like the exercises, these moves and tags are cautious design choices that no trainer or physical therapist has reviewed.

## Warm-up and cooldown

Moves are in `content/game-data.json` under `routines`: 12 warm-up and 6 cooldown moves, 30 seconds each, all standing or seated with no gear. They use the same injury tags as exercises, so one switch affects everything.

1. **Before a session** the app asks, "Anything sore or hurting today?" with **No** or a list of body areas. For each area the player picks **Sore** or **Pain** (see below), and today's quest is rebuilt.
2. **Warm-up** (strength days) uses the first 6 suitable moves in order. If fewer are suitable, they repeat to fill the 3 minutes.
3. **This hurts** is on every warm-up and cooldown move. It stops the move, switches it off, asks about an injury switch, then rebuilds the rest of the session.
4. **Cooldown** uses the first 4 suitable moves, then asks, "Did anything hurt?"
5. Switches stay on until the player turns them off in Settings. Pain reports never cost rewards.

## Soreness and pain

**Owner:** pain leaves the exercise out; soreness keeps it, with a caution.

| Answer | Exercises that stress that area | How long it lasts |
|---|---|---|
| **Pain** | Left out everywhere, by turning on the injury switch | Until the player turns it off |
| **Sore** | Still offered, with "Your shoulder is sore. Go gently, and stop if it turns into pain." | That day only |

**Owner:** for a sore area, offer an exercise that avoids it first when there is one, and do not raise its target that day. If the player is unsure which to pick, treat it as pain. Neither answer costs rewards.

## When there is nothing to swap to

**Owner:** when a muscle group has no safe exercise, only that group rests. The rest of the session goes ahead.

| Situation | Message | What happens |
|---|---|---|
| Injury or limit hides a whole muscle group | "Today is a day of rest for your shoulder. Let it recover. Push and Pull will rest too." | That slot goes to Mobility; the session continues |
| Injury or limits leave no training | "Today is a day of rest while your hip recovers." | Recovery quest offered; Away mode suggested from Milestone 3 |
| Already trained today | "Today's training is done. Rest is how you get stronger." | Extra training can still be logged |
| Missing gear is the reason | "No other exercise fits the gear you have." | Current exercise stays; never described as an injury |

If an injury and recovery both apply, the injury message is shown.

## Short quests

- A short quest counts as the type of exercise completed: strength, endurance or mobility.
- The week's list (for example S, E, S) crosses off the first entry of that type. The next quest is the first entry left.
- A strength short quest counts as a strength day, so strength is not planned the next day.
- A mobility short quest counts toward the weekly goal but crosses nothing off.

## Rules added to game-data.json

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
| Moves in warm-up / cooldown | 6 / 4, worked out from the minutes and the 30-second moves | **New** |

## Star map and Watchtower (Milestones 2 and 5)

- The whole star map is always visible. Skills stay locked until the skill before them is mastered, never by XP or Embers.
- **Owner:** the Watchtower lights up the routes and shows how far the player has reached. It grows in design and brilliance as new heights are reached. Details to be discussed at Milestone 5.

## Left for later milestones

- **Milestone 2:** moving targets, mastery, Trial, "Expedition" walks, side-by-side timers for exercises done one side at a time, and the welcome after a long break. Answers about effort, soreness and pain are already saved for this.
- **Milestone 3:** XP, Embers, loot, tokens, streaks, Away mode and the greeting after 7 quiet days. Sessions logged now stay in the log.
