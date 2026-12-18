# Studyfy pilot: session script (≈ 30 minutes, one participant at a time)

**Goal:** find where the core journey is confusing, and check three claims the submission depends on:
1. Onboarding takes about 3 minutes or less.
2. People can say why a block is where it is.
3. People understand that a replan is a proposal they can accept or keep.

Four short prompts, **A–D** (approved 2026-12-11, about 3 minutes in total), also check the repositioning ([VALIDATION_HYPOTHESES §3](../product/VALIDATION_HYPOTHESES.md#3-pilot-additions-four-short-prompts-about-3-minutes-in-total)):
- **A:** do the five reasons fit real misses?
- **B:** would people log a reason in a real week?
- **C:** can they see which goal a block is for?
- **D:** how do they experience streaks?

If the session runs long, drop D first, then C.

**Minimal data rule for A–D:**
- Write down **only a general category**, never details.
- Prompt A categories: the five reasons, **stuck / didn't understand it**, **other (one or two words)**, or **personal / prefer not to say**.
- If an answer touches health, family or private matters, write only "personal / prefer not to say", and don't ask follow-ups. The consent form promises this.

**Evidence rules (TEST_PLAN §5):** only real observations, written down as they happen. Report the actual number of participants. No statistics and no claims of benefit. Quotes are verbatim, or marked as paraphrased.

## Before the session
- **App ready:** the hosted demo or the local app (`docker compose up`, or the dev servers) is open in a fresh browser profile, signed out, on the sign-in page.
- **Paperwork:** a printed or on-screen [CONSENT.md](CONSENT.md), and a copy of [NOTES_TEMPLATE.md](NOTES_TEMPLATE.md) for this participant.
- **Timer:** a stopwatch, for onboarding.
- **ID:** the next participant ID (P1, P2, …). Write the ID-to-name key on paper or in a file **outside** the repository.

## 1. Welcome and consent (3 min)
> "Thanks for helping. This is a study planner I built for a hackathon. I'm testing the app, not you; if something is confusing, that's the app's fault and exactly what I need to know. Please think out loud as you go — what you're looking at, what you expect, what surprises you. I'll mostly stay quiet and won't help unless you're stuck."

Go through the consent form. Note the boxes ticked. If they don't consent, stop here and thank them.

## 2. Tasks (think-aloud, ≈ 20 min including prompts A–C)
Read each task aloud. **Don't** say the button names; say the goal. If they're stuck for about 60 seconds, give one hint and note "with help".

| # | Say | What to note |
|---|---|---|
| T1 | "Create an account with a made-up email like `p1@example.test`, and set Studyfy up for a normal week of yours." | **Start the timer** on the first onboarding screen, **stop** on "Here's what Studyfy will respect". Any step they hesitate on. Whether they read the consent step |
| T2 | "Add one more assignment that's due in about 5 days and would take you around 3 hours." | Whether they find What matters → Add task. Whether "estimate" is understood |
| T3 | "Look at your plan. Pick one study block and tell me why you think it's on that day and time." **Prompt C**, after they answer: "Which of your goals is this block for?" Then: "Would it help to see that here?" | First, their own explanation. **Then** whether they find "Why here?", and whether the reason matches what they expected. Do they notice protected rest days and the daily limit? **C:** could they tell the goal (yes / no / guessed); do they want it shown (yes / no / don't mind) |
| T4 | "Go to Today. Start a demo week if you're offered one. Imagine today you only have about an hour and low energy: tell Studyfy." | Whether they find the check-in. What they think "See the update" will do *before* opening it |
| T5 | "Look at the proposed change. Would you use it? Do whatever you'd really do." | Can they say what changes (lighter day, moved, deferred)? Do they realise nothing changed until they chose? Accept or keep, and why |
| A | **Prompt A, just before T6:** "Think of the last study session you planned but didn't do. What got in the way? Just the general reason, no details needed." Then, when the log dialog is open in T6: "Would one of these reasons fit that? Or none?" | **Category only** (see the minimal data rule above). Which option they'd pick, or "none" |
| T6 | "One of today's blocks didn't go well: it felt too big. Tell Studyfy, then see what it suggests." | Log dialog: is "felt too big" understood? Is the shorter-blocks preview understood? |
| B | **Prompt B, right after T6:** "In a real week, would you tap a reason like this when a block doesn't happen, or skip it?" | Yes / maybe / no, and why, in a few words |
| T7 | "Open the weekly review. What is it telling you? Would you accept the suggestion?" | Whether "not logged" vs "didn't happen" is clear. Whether the suggestion reads as advice or as pressure |
| T8 | "On your profile, what has Studyfy noticed about you, and is it fair?" | Whether "You said" vs "Your logs show" is clear. Any reaction that it's judging them |

## 3. Debrief (5 min)
Ask, write the answers verbatim where possible, and don't defend the app:
1. "In one sentence, what does Studyfy do?"
2. "Was there a moment you felt pushed to do more than you wanted?"
   - **Prompt D:** "Do you use streaks or badges in any app? What happens for you when one breaks?" Write it verbatim only if they ticked the quotes box; otherwise paraphrase it in a few words.
3. "What was most confusing?"
4. "Would you use something like this in exam weeks? Why or why not?"
5. "Anything you'd change first?"

## 4. After the session
- In the app, use Profile → "Delete my account" for the test account, with the participant watching if they like.
- Fill in the notes template the same day. Move bugs to the board as 7.1 defects; don't fix anything during a session.
- Don't put names, real emails or photos of people in the repository.

## Summary rules (for PROGRESS and the Devpost write-up)
- Say "n = N participants (classmates), informal think-aloud sessions". With 2 people, say 2.
- Report onboarding times as the individual values (for example "2:40, 3:15, 2:05"), not as a mean that suggests precision.
- Quote only people who ticked the quotes box.
- Findings are "what participants said and did", not "students find" or "users prefer".
- For prompts A–D, report counts of categories with the actual n (for example "2 of 4 said they'd tap a reason"). Never a percentage, and never a claim about students in general.
