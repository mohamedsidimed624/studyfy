# Demo video script (task 8.4)

**Target:** 2:50 or less; the hard limit is 3:00.
**For:** the owner, who records and narrates.
**Viewers:** hackathon judges.

The script follows the real screens of the demo week. Every beat was walked in the browser on 2026-12-10, and again on the redesigned screens on 2026-12-14. The storyboard frames in [`design/screenshots/phase8/storyboard/`](../design/screenshots/phase8/storyboard/) are from the first walk, so they show the screens before the redesign.

The narration has no weekday names and no hour counts, because the demo week is built from the day you record. Read any number off the screen.

## Before recording
1. **Server:**
   - Use the hosted URL if it is ready.
   - Otherwise write the `.env` file with two random secrets as the README shows, run `docker compose --profile full up --build app` and open http://localhost:8081 (demo mode is on there).
2. **Browser:**
   - a clean profile or a private window;
   - window 1280×720, or 1920×1080 at 125 % zoom;
   - bookmarks bar hidden, notifications off.
3. **A fresh demo account for each take:**
   1. Sign up with a made-up email (`take1@example.test`).
   2. Tick the consent box, then choose **Explore a demo week**.
   3. In the demo bar choose **Next morning** (or **Go to tomorrow morning** on an empty Today).
   4. Choose **See the update**, then **Use the updated plan**.
   5. Today should now show a simulated morning at 09:00 with five steps.
   - **If the demo bar shows a Sunday**, Today is the protected rest day. Press **Next morning** once more and accept the update.
4. **Checks:**
   - Rerun the COPY_AUDIT word scan if any copy changed since the last audit.
   - Re-read the claims list at the end of this file.

## The script
Narration doubles as the captions. Speak at about 150 words a minute: 288 words of speech (about 1:55), plus about 55 seconds of clicking. Beat 1 is the tightest (33 words in 12 s); if it rushes, start beat 2 a second later.

| # | Time | Screen and actions | Narration |
|---|---|---|---|
| 1 | 0:00–0:12 | **Today**, morning. No clicks | "Students often plan more than they can do. When a day goes wrong, the work just piles up. Studyfy is a planner that keeps your limits, and replans with reasons when life changes." |
| 2 | 0:12–0:26 | **Profile**: hover "What you told Studyfy" | "This is a made-up demo student. They told Studyfy: fourteen hours a week, Sundays off, at most three hours a day, nothing after nine p.m. Every fact is labelled by where it came from." |
| 3 | 0:26–0:54 | **Plan**: the "More work than time this week" banner, then the week (the Sunday rest day, "Free after 21:00"). Open **Why here?** on the first block, then close it | "Before scheduling, Studyfy checks whether the week fits. It doesn't: the work due by the first deadline needs more time than these limits give. So it says so, offers ways to make room, and squeezes nothing in. Rest stays protected, and every block answers: why here?" |
| 4 | 0:54–1:12 | **Today**: point at the breaks and a "First step (10 min)". Check in: **1 h**, **Low**, **OK**, then **Save check-in** | "Today is a short list, with breaks between blocks, and hard tasks start with a ten-minute first step. Say today is a low-energy day, with one hour to spare." |
| 5 | 1:12–1:40 | **See the update**: "Lighter day" and "Moved off …, which is planned lighter because you reported low energy". **Use the updated plan**. **Log** the one block: **Done**, **Save**. "You've done enough for today" | "Studyfy proposes a lighter day, and every move says why. Nothing changes until you accept. Finish today's one block, and that's it: you've done enough for today. Rest counts too." |
| 6 | 1:40–2:10 | **Next morning**, **See the update**, **Use the updated plan**. **Log** the first block: **Didn't happen**, **It felt too big** ("That happens. The work isn't lost"), **Save**. **See the update**, then scroll the dialog down to that block's work. It is listed again, under the kind of change it is, with the reason "You said this felt too big, so it is planned in shorter blocks of up to 25 min". On the 2026-12-14 walk it was under "Added": "40 min planned", with "Placed again because an earlier block didn't go as planned — within your limits, nothing doubled up". **Use the updated plan**, then point at that work on Today, now in shorter blocks (two 20-min blocks on that walk) | "Next morning, a block didn't happen. It felt too big. No red marks, no lost streak. The update places that work again in shorter blocks, inside the same limits. Nothing doubled up, nothing pushed into the evening." |
| 7 | 2:10–2:34 | **What matters**, **Add task**: "Chemistry quiz revision", Exam prep, due in 3 days, 180 min (speed up the typing in the edit). **Plan**, **See the update**: "Not planned this week: … doesn't fit this week within your limits". **Use the updated plan**. Show the banner naming the deadline that's short and the ways to make room | "Then a quiz lands. Studyfy won't cram it in. The update says plainly that it doesn't fit, and the plan names the deadline that's short, with ways to make room: move lower-priority work, aim lighter, or ask for an extension." |
| 8 | 2:34–2:50 | **Review**: logged against planned, "Not logged … counted as unknown", rest days kept, the one suggestion. End card: "Studyfy · Ryze Hacks 2026 · Wellbeing & Productivity · demo data is made up" | "The weekly review compares planned and logged time, keeps unlogged blocks separate, and offers one suggestion you can take or leave. Studyfy doesn't measure stress or promise better grades. It keeps your limits, explains every change, and you decide." |

**If the take runs long, cut in this order:**
1. In beat 2, show the Profile without narration and start beat 3's narration over it.
2. In beat 3, skip the "Why here?" dialog: the replan beats show reasons anyway.
3. In beat 8, drop the end card.

**Optional insert (only if both rehearsals come in under 2:40):** the study session, which shows the track's "break reminders". In beat 5, instead of **Log** on the one block, press **Start**, choose **5 min** under "Then a break of", **Start**, wait about 3 seconds, **Stop here and take the break** ("Time for a 5 min break"), then **Log this block**: **Done**, **Save**. Narration (about 8 s): "If it helps, start a focus session. You choose the lengths; when it's time, it reminds you to take your break." The session timer counts real time, not the demo clock, so don't wait for it to run out on camera; the break screen will say "You did 1 min of focus", which is accurate. Make no claim that any length is best.

**If pilot sessions happened**, replace the first sentence of beat 8 with one sentence of real findings: "In a small pilot with N classmates, …" Use the actual n and real words only. Never add a pilot line otherwise.

## What must be visible (check each take)
- [ ] The demo bar ("Demo account · made-up data") is on screen in every beat after the first.
- [ ] Beat 3: "Nothing extra was squeezed in."
- [ ] Beat 5: a "Moved off …" reason and "You've done enough for today".
- [ ] Beat 6: "That happens. The work isn't lost", "shorter blocks of up to 25 min" in the update, and that work in shorter blocks on Today.
- [ ] Beat 7: "Not planned this week" in the preview.
- [ ] Total time ≤ 2:50 after editing; captions on; plays logged out (8.5).

## Rehearsal log (two rehearsals before recording)
| Take | Date | Length | Over/under | What to fix |
|---|---|---|---|---|
| R1 | | | | |
| R2 | | | | |

## Claims check (PROJECT_BRIEF §6)
| Line | OK because |
|---|---|
| "Students often plan more than they can do" | Motivated by the planning-fallacy finding (Buehler et al. 1994). It is a framing, not a statistic |
| "keeps your limits" | Daily maximum, rest days and the no-study-after time are hard constraints, property-tested |
| "replans with reasons" / "every move says why" | Every change carries a reason (engine and integration tests) |
| "Nothing changes until you accept" | Preview ≠ apply (`AdaptLoopIntegrationTest`) |
| "squeezes nothing in" / "won't cram it in" | No-cram rule; what doesn't fit is listed (`AdaptationTest`) |
| "doesn't measure stress or promise better grades" | A disclaimer, which is required |

**Not said anywhere:** reduces stress, improves wellbeing or grades, "science-backed", "proven".
