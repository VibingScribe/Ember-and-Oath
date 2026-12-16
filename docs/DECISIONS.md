# Decisions

One line per decision, newest last.

- 2026-12-15: The repository is public so GitHub Pages is free; a privacy scan runs before every commit and every publish.
- 2026-12-15: The published page has a content security policy, so it cannot load code from, or send data to, any other site.
- 2026-12-15: GitHub Actions are pinned to exact versions and get only the permissions they need.
- 2026-12-15: The build stops if `content/game-data.json` fails its checks; the checking code is not sent to the phone.
- 2026-12-15: New versions download in the background and appear the next time the app is opened, never during a session.
- 2026-12-15: Dexie waits until Milestone 1, when there is something to save.
- 2026-12-15: Offline mode is tested in Chromium and on the real iPhone, because the WebKit test browser does not cover it reliably.
- 2026-12-15: Accepted 4 moderate npm warnings in the offline-support build tool (glob, minimatch); they only read our own files and are not in the app.
- 2026-12-15: Owner: the warm-up and cooldown must respond to injury switches and catch pain reports.
- 2026-12-15: Owner: a short quest uses the strength or endurance turn that matches the workout completed.
- 2026-12-15: Owner: when no swap exists, show a day-of-rest message that gives recovery or injury as the reason, whichever fits best.
- 2026-12-15: Owner: the full star map is always visible, with skills locked by progression; the Watchtower adds to it.
- 2026-12-15: Owner: Milestone 0 phone check passed.
- 2026-12-15: Owner: Lowering-only push-up gets a Knee tag, because the knees take strain getting back up.
- 2026-12-15: Owner: when a muscle group has no safe exercise, only that group rests, not the whole day.
- 2026-12-15: Owner: pain in an area leaves its exercises out; soreness keeps them, with a caution.
- 2026-12-15: Owner: the Watchtower lights up routes and reach, and grows grander with progress; details at Milestone 5.
- 2026-12-15: Owner: soreness lasts for that day only, holds targets for that area, and is treated as pain when the player is unsure.
- 2026-12-15: The repository moved to a new GitHub username and its early commits were rewritten to match; the app's address changed with it.
- 2026-12-16: Owner: started Milestone 1 with the warm-up moves and missing rules from the Milestone 1 draft.
- 2026-12-16: Short sessions skip muscle groups that are resting and train the next ones; Mobility fills only turns no strength group can use, so strength days stay strength days.
- 2026-12-16: No exercise appears twice in one session, so a session can be shorter than planned when much is resting.
- 2026-12-16: Once the weekly goal is met, Camp offers recovery first and "Train anyway" second, even if a short Mobility quest left a turn unused.
- 2026-12-16: If the type due today has nothing safe, the other type takes its place; if neither is possible, it is a day of rest.
- 2026-12-16: The first save format (version 1) holds the profile, weekly goals, today's soreness, the open session and the session log; progress and wallet join it in Milestones 2 and 3.
- 2026-12-16: The health question at first launch is never saved.
- 2026-12-16: A quest left open overnight is closed the next day and keeps whatever was done.
- 2026-12-16: A session counts when at least one set is logged or pain is reported; one with nothing done is dropped without comment.
- 2026-12-16: "This hurts" and "Did anything hurt?" appear in every kind of quest, not only strength days.
- 2026-12-16: Zod's small version now ships in the app, because backup files must be checked on the phone before they replace anything.
