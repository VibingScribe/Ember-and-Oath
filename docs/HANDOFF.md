# Ember & Oath: build handoff for Claude Code

*Working title; check the name is free before sharing publicly. Version 1 plan, 15 December 2026.*

A fantasy RPG for iPhone where real training levels up your character. This file holds the plan and the rules. `game-data.json` holds every exercise, target, injury tag, reward and cost. If the two disagree on a number, `game-data.json` wins; tell the owner.

## 1. Start here

**For the owner**

1. Create a GitHub repository with a README.
2. Upload `HANDOFF.md` and `game-data.json` to it.
3. Open Claude Code on that repository and paste this:

> Read HANDOFF.md and game-data.json in full. Do Milestone 0 only. Before you write code, list anything unclear or contradictory and give me a short plan. When it is done, give me the phone checklist and stop until I say it passed.

**For Claude Code**

- Build one milestone at a time. Stop after each one until the owner says it passed.
- The owner does not write code. Explain choices in plain English.
- In Milestone 0, create `CLAUDE.md` from section 11 so these rules load in every session.
- Use the current stable version of each tool. Do not guess version numbers.

## 2. What we are building

**Player:** a beginner with no assumed injuries, training at home with no equipment, on an iPhone.

**What makes this player quit, and the answer to each:**

| Reason for quitting | Design answer |
|---|---|
| Boredom | Exercise swaps, branching paths, loot rolls, a camp to build, story pages |
| Inconsistency | Flexible weekly goal, 5-minute short quest, rest tokens, no-guilt return |
| No visible progress | Every session shows what changed and the next target; a "then and now" page every four weeks |

**Principles**

1. Real performance unlocks exercises. XP never does.
2. Rest is part of the game. It never costs progress.
3. Rewards are never taken away. No shame messages, purchases or ads.
4. Progress means ability. Version 1 does not track weight, calories or body photos.
5. Safety rules always beat game rules.

**Theme:** a traveler rebuilds a ruined camp and relights its fires. Borrow the *mechanics* the owner loves, never names, art, text or music from those games:

| Inspiration | Mechanic used here |
|---|---|
| Oblivion, Skyrim | Skills grow by using them; the skill tree looks like a star map |
| Fallout | A perk choice every five character levels (Milestone 5) |
| Baldur's Gate 3 | A visible d20 roll for loot after training |
| Stardew Valley | A camp that grows, calm days, small daily choices |
| Project Zomboid | A lifetime "days on the road" count that never resets |

## 3. Core loop

```
Open camp -> see today's quest -> train -> log sets and effort
   ^                                              |
   |                                              v
Build camp / pick next skill <- XP, Embers, d20 loot, "what changed" screen
```

| Rhythm | Player does | Reward |
|---|---|---|
| Daily, training day | Training session, or a 5-minute short quest | 120 XP, 10 Embers, one loot roll (short quest: 50 XP, 4 Embers, no roll) |
| Daily, recovery day | One of: 5-minute mobility, an easy walk, or slow breathing | 30 XP, 3 Embers |
| Weekly | Meets the weekly session goal | 150 XP, 20 Embers, a chest with an uncommon or better item |
| Every 4 weeks (a "chapter") | Succeeds in at least 3 of the 4 weeks | 400 XP, 60 Embers, a story page |
| Streak | Successful weeks in a row | Embers and a title at 2, 4, 8, 16, 26 and 52 weeks |

Extra XP: 10 for beating a previous personal best (two a day at most; a first attempt is not a best) and 150 plus 15 Embers for mastering a skill.

## 4. Skill tree, version 1

Six branches with five skills each. Levels 1 to 3 form the trunk, then each branch forks into two paths. Each skill has at least two exercises. Mastering **one** exercise masters the skill, so a swap is always available.

Targets read "start -> goal". "/side" means each side. "Rounds" are 3 minutes long.

**Push** (Shieldbearer)

| Level | Skill | Exercises and targets |
|---|---|---|
| 1 | Wall push | Wall push-up 2 x 8 -> 14 reps; Close-hand wall push-up 2 x 6 -> 12 reps |
| 2 | Incline push | Counter push-up 3 x 6 -> 12 reps; Slow counter push-up 3 x 4 -> 8 reps |
| 3 | Low push | Knee push-up 3 x 5 -> 12 reps; Low incline push-up 3 x 5 -> 12 reps |
| 4A | Full push-up (Strength path) | Push-up 3 x 3 -> 10 reps; Lowering-only push-up 3 x 3 -> 8 reps |
| 4B | Overhead press pattern (Overhead path) | Counter pike press 3 x 4 -> 10 reps; Band overhead press 3 x 6 -> 12 reps [needs band] |

**Pull** (Archer)

| Level | Skill | Exercises and targets |
|---|---|---|
| 1 | Wake the upper back | Seated shoulder-blade squeeze 2 x 8 -> 14 reps; Face-down W raise 2 x 6 -> 12 reps |
| 2 | Open the back | Wall angel 3 x 6 -> 12 reps; Reverse snow angel 3 x 5 -> 10 reps |
| 3 | Back endurance | Face-down Y-T-W 3 x 3 -> 8 reps; Standing hinge Y-T-W 3 x 3 -> 8 reps |
| 4A | Row (Row path) | Band row 3 x 8 -> 15 reps [needs band]; Sliding floor pull 3 x 4 -> 10 reps [needs smooth floor] |
| 4B | Hang (Hang path) | Dead hang 3 x 10 -> 30 s [needs bar]; Foot-assisted pull-up 3 x 3 -> 8 reps [needs bar] |

**Legs** (Mountaineer)

| Level | Skill | Exercises and targets |
|---|---|---|
| 1 | Rise | Sit-to-stand 2 x 8 -> 14 reps; Glute bridge 2 x 8 -> 16 reps |
| 2 | Squat | Bodyweight squat 3 x 8 -> 15 reps; Marching glute bridge 3 x 5 -> 10 reps/side |
| 3 | Single-leg control | Reverse lunge 3 x 5 -> 10 reps/side; Wall-supported single-leg hinge 3 x 5 -> 10 reps/side |
| 4A | Single-leg strength (Strength path) | Rear-foot-raised split squat 3 x 4 -> 10 reps/side; Single-leg glute bridge 3 x 5 -> 12 reps/side |
| 4B | Spring (Power path) | Small squat jump 3 x 3 -> 8 reps; Single-leg calf raise 3 x 6 -> 12 reps/side |

**Core** (Sentinel)

| Level | Skill | Exercises and targets |
|---|---|---|
| 1 | Brace | Lying heel tap 2 x 6 -> 12 reps/side; Counter plank 2 x 15 -> 30 s |
| 2 | Plank | Forearm plank 3 x 15 -> 40 s; Dead bug 3 x 5 -> 10 reps/side |
| 3 | Side strength | Bent-knee side plank 3 x 10 -> 30 s/side; Bent-knee side lower 3 x 5 -> 10 reps/side |
| 4A | Moving plank (Stability path) | Plank shoulder tap 3 x 4 -> 10 reps/side; Forearm plank leg lift 3 x 4 -> 10 reps/side |
| 4B | Curl and hollow (Flexion path) | Tucked hollow hold 3 x 10 -> 30 s; Reverse crunch 3 x 5 -> 12 reps |

**Endurance** (Pathfinder)

| Level | Skill | Exercises and targets |
|---|---|---|
| 1 | First steps | Easy walk 10 -> 20 min; Seated march 6 -> 12 min; Seated punches 6 -> 12 min |
| 2 | Brisk pace | Brisk walk 15 -> 25 min; Brisk seated march 10 -> 20 min; Brisk seated punches 10 -> 20 min |
| 3 | Intervals | Walking intervals 5 -> 8 rounds; Seated intervals 4 -> 7 rounds |
| 4A | Walk-run (Runner path) | Walk-run 4 -> 8 rounds; Power march intervals 4 -> 8 rounds |
| 4B | Long road (Traveler path) | Long walk 30 -> 60 min; Steady bike ride 20 -> 45 min [needs bike] |

**Mobility** (Windwalker)

| Level | Skill | Exercises and targets |
|---|---|---|
| 1 | Daily reset | Standing joint flow 3 -> 5 min; Slow breathing rest 3 -> 5 min |
| 2 | Hips and hamstrings | Half-kneeling hip stretch 2 x 20 -> 40 s/side; Chair hamstring stretch 2 x 20 -> 40 s/side |
| 3 | Upper back and chest | Open book rotation 2 x 5 -> 10 reps/side; Chair upper-back opener 2 x 5 -> 10 reps |
| 4A | Deep squat (Ground path) | Supported deep squat hold 2 x 15 -> 45 s; Knee-to-wall ankle rock 2 x 6 -> 12 reps/side |
| 4B | Long line (Reach path) | Soft-knee forward fold 2 x 15 -> 45 s; Wall overhead reach 2 x 15 -> 45 s |

**Known limit:** pulling muscles are hard to train without equipment. With no gear at all, the Pull branch stops at level 3. A smooth floor and towel or a resistance band opens Row, and a securely mounted bar opens Hang. The app must say this plainly.

### The full map, for later

Keep the data model ready for these. Do not build them in version 1.

| Expansion | Adds |
|---|---|
| A. Deeper tiers | Levels 5 to 8 on every path |
| B. Lower leg and balance | Calves, shins, feet, single-leg balance |
| C. Hips all around | Inner and outer hip strength, hip rotation |
| D. Grip, wrist and forearm | Holds, wrist range, carries |
| E. Neck and posture | Gentle neck strength and range |
| F. Full flexibility | Splits, backbend, overhead and rotation paths |
| G. Gear packs | Bands, dumbbells, pull-up bar, full gym |
| H. Other cardio | Cycling, swimming, rowing, jump rope |

## 5. Training rules

### Planning a week

- Default: 3 training days of 25 minutes. The player can choose 1 to 6 days and 10 to 60 minutes.
- Day changes start next Monday. If the player joins midweek, that week's goal is the smaller of their goal and the days left, counting today. Weeks start Monday; a day starts at 4 a.m. local time.
- The plan is a queue, not a fixed calendar. A missed Monday quest is simply next in line on Tuesday.
- Day types, where S is strength and E is endurance: 1 day S; 2 days S S; 3 days S E S; 4 days S E S E; 5 days S E S E S; 6 days S E S E S E. The type is picked by how many sessions are already done this week. Past the end of the list, offer recovery.
- Never plan strength two days in a row. If S falls the day after S, serve E instead.
- Only one training session or short quest a day earns rewards and counts toward the goal. The recovery reward is also once a day, and only on days without a training session. More can be logged, with a friendly note that rest is part of training.

### Building a session

- **Strength day:** 3-minute warm-up, then exercises, then a 2-minute cooldown. Allow 5 minutes for each exercise. Slots = (minutes - 5) / 5, rounded down, from 1 to 4. Fill slots with one skill from Push, Pull, Legs and Core, least recently trained first (ties go in that order).
- If a branch has nothing safe to offer, skip it and give the slot to Mobility. If at least 5 minutes are left over, offer Mobility. If at least 10 are left, offer Endurance when its target fits.
- 25 minutes or more trains all four strength branches each strength day. With shorter sessions, or only 1 training day a week, say that muscle groups will be trained less than twice a week.
- **Endurance day:** the current Endurance exercise starting at an easy pace, then Mobility if 5 minutes are left. If the target is longer than the player's session, offer the full version as an "Expedition" or a shortened one. A shortened one earns full rewards and leaves the target unchanged.
- **Recovery day:** the current Mobility skill, an easy walk (the Level 1 walk, 10 to 20 minutes, if available) or slow breathing. Breathing has no injury tags, so there is always something to do. Mobility done here counts as skill progress; recovery walks do not.
- **Short quest:** one exercise, about 5 minutes. It counts toward the weekly goal.

### Choosing the skill and exercise

- Active skill in a branch: the one the player picked, or else the lowest unlocked skill not yet mastered that has an available exercise.
- If none is open, repeat the highest mastered skill with an available exercise, at its goal, as maintenance.
- An exercise is available when it matches no active injury, no active limit, needs only gear the player has, and is not switched off by the player.

### Moving targets

Each exercise keeps its own target. After the sets, the player answers one question: **Too easy / About right / Very hard**.

| Result | Next target |
|---|---|
| All sets met, too easy | Up 2 steps |
| All sets met, about right | Up 1 step |
| All sets met, very hard | Same |
| Missed the target | Same; after 2 misses in a row, down 1 step |

- Never go above the goal or below the start.
- **Mastery:** meet the goal in all sets on 2 different days, confirm good form, and report no pain. The skill's children then unlock.
- **Trial:** once a day per branch, the player may try the goal of the active skill right away. A met trial counts as one of the 2 days. A failed trial changes nothing. This stops fitter players being held back.
- **After a break:** 14 days or more without any logged activity lowers targets by 2 steps. 28 days or more returns them to the start. Mastered skills stay mastered.

### Pain, injuries and limits

- Settings has eight injury switches: neck, shoulder, elbow, wrist or hand, lower back, hip, knee, ankle or foot. It also has "no jumping or running", "no getting down to the floor" and an on/off switch for every exercise.
- Switching one on hides matching exercises everywhere at once, including in today's quest. A skill with nothing left shows as **Sealed**, not failed, and says why.
- A sealed skill does not count as mastered, so harder skills behind it stay locked.
- Switching an injury off returns the affected exercises to their starting target.
- A **This hurts** button is on every exercise. It stops the exercise, records no miss, keeps full rewards, switches that exercise off until the player turns it back on, and asks whether to set an injury switch.

Highest level reachable in each branch, with no gear, when one switch is on (0 means the whole branch is sealed):

| Switch on | Push | Pull | Legs | Core | Endurance | Mobility |
|---|---|---|---|---|---|---|
| None | 4 | 3 | 4 | 4 | 4 | 4 |
| Neck | 4 | 3 | 4 | 4 | 4 | 2 |
| Shoulder | 0 | 0 | 4 | 1 | 4 | 4 |
| Elbow | 0 | 3 | 4 | 4 | 4 | 4 |
| Wrist or hand | 0 | 3 | 4 | 4 | 4 | 4 |
| Lower back | 3 | 2 | 4 | 0 | 4 | 2 |
| Hip | 4 | 3 | 0 | 2 | 2 | 1 |
| Knee | 4 | 3 | 4 | 4 | 3 | 4 |
| Ankle or foot | 4 | 3 | 2 | 4 | 3 | 4 |
| No jumping or running | 4 | 3 | 4 | 4 | 4 | 4 |
| No getting down to the floor | 4 | 3 | 4 | 1 | 4 | 4 |

### Safety text

- First launch: "This game gives general fitness guidance for adults. It is not medical advice." Then ask whether the player has a heart condition, chest pain, dizziness or fainting, a recent surgery or injury, is pregnant, or has been told to limit exercise. If yes, advise talking with a health professional first, and link to the PAR-Q+ at eparmedx.com. Do not copy the PAR-Q+ questions into the app; they are copyrighted.
- Show on the warm-up screen and in Settings: "Stop if you feel chest pain, faintness or unusual shortness of breath, and get medical help."
- Injury tags are a cautious filter, not clearance to train with an injury. Say so beside the switches.
- Gender is optional (woman, man, nonbinary, custom, skip). It only affects how the character is addressed. It never changes targets.

## 6. Reward rules

**Character level.** Going from level L to L+1 costs 100 + 25 x (L - 1) XP. Levels bring titles, looks and perks, never harder exercises.

**Embers.** The only currency. It is earned by playing and spent on the camp:

| Upgrade | Cost | Effect |
|---|---|---|
| Fire pit | 50 | Lights your camp. The fire grows with your streak. |
| Bedroll and tent | 90 | Adds a recovery-day scene. |
| Herb garden | 150 | Plants grow one stage for each training session. |
| Quest board | 230 | Adds one extra choice of daily quest. |
| Forge | 330 | Lets you recolor the gear you have found. |
| Library | 450 | Opens collected story pages. |
| Stable and companion | 600 | Adds an animal companion to the camp. |
| Watchtower | 780 | Reveals the full star map of skills. |

**Loot roll.** Roll a d20 after a full training session: 1-12 common, 13-17 uncommon, 18-19 rare, 20 legendary. Four commons in a row make the next one at least uncommon. Give unowned items first; once a tier is complete, pay Embers instead (3, 6, 12 or 25). The weekly chest uses the same roll, with commons raised to uncommon. Items only change looks. Version 1 has 40.

**Weekly success.** Sessions done + rest tokens used >= weekly goal. Tokens are spent automatically at week's end, only if they complete the goal and at least 1 session was done. Start with 2, hold 2 at most, and earn 1 for every 2 successful weeks. Spend before earning.

**Streak.** It counts successful weeks, not days.

- One missed week: the streak pauses and the fire burns low. The next successful week continues the count.
- Second missed week in a row: the streak halves, rounded down. This happens once per absence, however long.
- Best streak and "days on the road" never go down. Each milestone pays once.
- **Away mode** (travel or illness) pauses weeks so they count as neither success nor miss. The current chapter waits too. The first chapter starts with the player's first week.

**Return.** After 7 or more quiet days, greet the player with a short quest and one line about what they have already built. Never mention what was lost.

### Balance check already run

A simulation played 300 random one-year runs for each type of player using these rules. The results below are medians. Player behavior was assumed, so this tests the arithmetic, not whether the game motivates anyone. A milestone here means a level-up, mastered skill, camp upgrade, streak title or chapter. Without gear, 28 of the 30 skills can be reached. Retune with real play data after Milestone 3.

| Player | Skills at 4 / 12 / 26 weeks | Level at 4 / 12 / 26 weeks | Camp upgrades at 12 weeks | Longest wait between milestones, first 12 weeks | Best streak in a year |
|---|---|---|---|---|---|
| Steady: attends 95%, 3 x 25 min | 7 / 17 / 27 | 15 / 27 / 39 | 6 of 8 | 7 days | 52 weeks |
| Typical: attends 75% | 4 / 12 / 23 | 13 / 23 / 34 | 5 of 8 | 9 days | 25 weeks |
| Struggling: attends 50% | 1 / 6 / 13 | 8 / 16 / 24 | 3 of 8 | 14 days | 5 weeks |
| Keen: 95%, 5 x 30 min | 8 / 25 / 28 | 17 / 31 / 44 | 6 of 8 | 6 days | 52 weeks |
| Short sessions: 90%, 3 x 15 min | 2 / 11 / 20 | 13 / 25 / 37 | 5 of 8 | 8 days | 51 weeks |

Version 1 gives a steady player about six months of new skills, so start Expansion A or G before month four or five.

## 7. Screens

Bottom tabs: **Camp** (home, today's quest, streak fire), **Skills** (star map), **Chronicle** (progress), **Settings**.

- **First launch:** safety note, name, optional gender, injuries and limits, gear, days and minutes. Under two minutes, with every step changeable later.
- **Quest:** one exercise at a time with a how-to, target, large buttons, rest timer, Swap and This hurts.
- **What changed:** after each session, at least one personal line such as "Wall push-up: 10 -> 12", then XP, Embers and the roll.
- **Skill details:** plain exercise name first, fantasy name second, then the goal and distance to it.
- **Chronicle:** body map that brightens with mastered skills, then-and-now cards, active minutes a week beside the 150-minute health guideline, lifetime totals.

**Look:** dusk, firelight and a night-sky star map. One-handed use, buttons at least 44 points, text at least 16 px, strong contrast. Respect Reduce Motion, support VoiceOver, and never use color alone to show state.

## 8. Technical plan

| Part | Choice | Why |
|---|---|---|
| App type | Installable web app (PWA) | Works offline on iPhone with no App Store or Mac |
| Code | React, TypeScript, Vite | Common, well documented |
| Storage | IndexedDB through Dexie | Saves on the phone; no account or server |
| Data checks | Zod | Catches mistakes in `game-data.json` at build time |
| Tests | Vitest for rules, Playwright (WebKit, iPhone size) for flows | Rules are tested without the screen |
| Hosting | GitHub Pages, deployed from `main` | Free for public repositories; the code is public but player data stays on the phone |

```
CLAUDE.md            project rules, from section 11
docs/HANDOFF.md      this plan
docs/DECISIONS.md    one line per decision
content/game-data.json
src/engine/          pure rules: availability, planner, progression, rewards, streak
src/data/            save, load, backup, upgrades
src/screens/         one folder per screen
src/components/      shared buttons, timer, cards
tests/               engine and flow tests
```

**Engine rules:** functions in `src/engine/` take data in and return data out. They never read the clock, storage or randomness directly; pass in `now` and `rng` so tests are repeatable.

**Save data**

- `profile`: name, gender (optional), injuries, limits, gear, switched-off exercises, days, minutes
- `progress`: for each exercise, its target, misses and goal days; mastered skills with dates; picked skill per branch
- `wallet`: XP, Embers, rest tokens, loot, camp, titles, commons in a row
- `weeks`: goal, sessions, tokens used, result
- `events`: a permanent log of sessions with results and the rewards granted, so later balance changes never alter past rewards
- `saveVersion`: every format change needs an upgrade step and a test

**iPhone limits to design around**

- Install to the Home Screen **before** starting a character. Safari and the installed app can keep separate data.
- Ask for persistent storage with `navigator.storage.persist()`. iOS can still clear data, so include backup and restore from Milestone 1 and a reminder every 4 weeks.
- Timers must compare clock times, because iOS pauses web apps in the background. Use Screen Wake Lock when available and work without it.
- Push notifications need a server, so version 1 has none. Suggest a repeating iPhone reminder.
- A web app cannot read Apple Health. If that or widgets become essential, plan a native app later; the separate engine and data files make that easier.

## 9. Milestones

Every milestone ends with passing tests, a live version on the phone, updated notes and the owner's approval. Use each one for a few real days before moving on.

### Milestone 0: Foundation
- **Build:** project, files moved to the places shown in section 8, `CLAUDE.md`, data checks, automated tests, deployment, a placeholder Camp screen.
- **Tests:** `game-data.json` loads and passes section 10, part A.
- **Phone check:** open the link in Safari, add to Home Screen, open from the icon, turn on airplane mode, open again.

### Milestone 1: Train and log
- **Build:** first launch, injury and limit switches, session planner, quest screen with timer and effort question (saved now, used from Milestone 2; until then every exercise stays at its Level 1 start), This hurts, saving, backup and restore.
- **Tests:** part B, plus a flow from first launch to a finished session.
- **Phone check:** finish a real session; switch on Knee and see Sit-to-stand change to Glute bridge; close and reopen; export, then restore.

### Milestone 2: Skill tree
- **Build:** star map, moving targets, mastery, Trial, forks, Sealed and Needs gear states, break handling.
- **Tests:** part C.
- **Phone check:** see a target rise after "About right"; pass a Trial; tap a locked skill and understand what opens it.

### Milestone 3: Rewards and streaks
- **Build:** XP, levels, Embers, d20 roll, weekly goal, tokens, streak, chapters, Away mode, the What changed screen.
- **Tests:** part D.
- **Phone check:** use it for two weeks, missing one session on purpose. Was anything discouraging or confusing?

### Milestone 4: Visible progress
- **Build:** Chronicle, body map, then-and-now cards, active minutes.
- **Tests:** totals match the event log; a day-one player sees a useful page.
- **Phone check:** can you say what improved within ten seconds?

### Milestone 5: Camp, story and perks
- **Build:** camp upgrades, loot looks, story pages, companion, a perk choice every 5 levels. Perks add convenience or looks, never extra training load.
- **Tests:** purchases never go below zero Embers; nothing is bought twice; existing saves upgrade safely.
- **Phone check:** does the camp make you want to open the app on a rest day?

### Milestone 6: Tune, then expand
- **Build:** adjust numbers using real logs, then add one expansion from section 4 at a time.
- **Tests:** run every earlier test again, and data checks on all new content.

## 10. Required tests

**A. Data**
1. 30 skills, 62 exercises, 40 loot items, with no repeated IDs.
2. Every required skill exists, is one level lower and is in the same branch.
3. Every (goal - start) divides evenly by its step.
4. Every injury tag and gear tag is in the master lists.
5. For all 256 combinations of injuries, even with both limits on, at least one Mobility Level 1 exercise is available.

**B. Planner**
1. 25 minutes on a strength day gives Push, Pull, Legs and Core.
2. 15 minutes gives 2 strength exercises; next strength day gives the other two.
3. With Shoulder on, no exercise tagged shoulder appears and Push and Pull are sealed.
4. Strength yesterday and strength due today gives endurance.
5. This hurts records no miss and switches that exercise off until the player turns it back on.

**C. Progression**
1. Wall push-up starts at 8 reps. Met and about right -> 10. Too easy -> 12. Very hard -> 8.
2. Always about right: 8, 10, 12, 14, 14 -> mastered on the fifth session.
3. Two goal results on the same day count once.
4. Target 12, two misses in a row -> 10.
5. 14 days away: 12 -> 8. 28 days away: any target -> start.
6. A sealed Level 2 keeps Level 3 locked.

**D. Rewards**
1. A new player's first full session gives 120 XP -> level 2 with 20 XP.
2. Reaching level 10 takes 1,800 XP in total.
3. Goal 3, done 2, 2 tokens -> success, 1 token left.
4. Goal 3, done 0, 2 tokens -> missed, still 2 tokens.
5. Streak 10: one miss -> 10; two misses -> 5; three misses -> 5; next success -> 6.
6. After 4 commons in a row, the next roll is uncommon or better.
7. An Away week changes neither streak nor tokens.
8. Two sessions on one day pay once.
9. A session where This hurts was used still pays in full.

## 11. Contents of CLAUDE.md

```markdown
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
```

## 12. Evidence behind the design

- **Keep it simple and repeatable.** The 2026 American College of Sports Medicine position stand favors consistency over complexity, training major muscle groups at least twice a week, and 2-3 sets for strength. It also found clear gains from bodyweight and home training. Two strength days a week meet that frequency. https://acsm.org/resistance-training-guideline/
- **Health guideline.** The World Health Organization advises adults to do 150-300 minutes of moderate activity a week plus strength work on 2 or more days. The default plan is a starting point below the aerobic amount; the Chronicle shows the gap without judging. https://www.ncbi.nlm.nih.gov/books/NBK566048/
- **Gamification helps modestly and can fade.** A review of 16 trials found a small-to-medium effect (g = 0.42), falling to a very small-to-small one (g = 0.15) about 14 weeks after programs ended. So the game ties rewards to real ability and keeps adding content. https://www.jmir.org/2022/1/e26779
- **Slack beats all-or-nothing.** Research by Sharif and Shu found that goals with a few "emergency" skips improved persistence, which is the basis for rest tokens. https://anderson-review.ucla.edu/emergency-reserves/
- **Habits take months.** Reported medians are 59-66 days and means 106-154 days, with wide variation. Streak milestones at 8 and 16 weeks sit near those ranges. https://pmc.ncbi.nlm.nih.gov/articles/PMC11641623/
- **Talk test.** Moderate effort means you can talk but not sing. https://www.cdc.gov/physical-activity-basics/measuring/
- **iPhone storage.** https://webkit.org/blog/14403/updates-to-storage-policy/

Exercise order, starting targets, goals and injury tags are cautious design choices based on common beginner progressions. They are not taken from a single published program, and a trainer or physical therapist has not reviewed them. Get that review before sharing the app with other people.
