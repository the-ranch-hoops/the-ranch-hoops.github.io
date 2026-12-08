# MVYB Hoops — Winter 2026–27

Team apps for parents and guardians, plus the Coaches' Hub.

| App | Link |
|---|---|
| Buffaloes · 5/6 Basketball | https://the-ranch-hoops.github.io/buffs/ |
| Nuggets · 3/4 Basketball | https://the-ranch-hoops.github.io/nuggets/ |
| Lakers · 1/2 Basketball | https://the-ranch-hoops.github.io/lakers/ |
| Coaches' Hub | https://the-ranch-hoops.github.io/coach/ |

## How it fits together
- **Coaches' Hub** (`coach/`): rotations, scouting, practice plans, playbook, stats — coaches only. Its **Parents** tab approves families, posts news/picture day/league info with attachments, and shows RSVPs.
- Anything a coach changes in the Hub (practices, games, scores, standings, roster numbers) is published to the right team app automatically.
- **Team apps** (`buffs/`, `nuggets/`, `lakers/`): parents sign in, ask to join, and once approved see Schedule, News, Team, Standings and can RSVP. They install to the home screen with the team logo.
- Data lives in Firebase (project `mvyb-hoops`): sign-in and Firestore. `firestore.rules` decides who sees what — coach-only data never reaches parents.

## One-time Firebase steps
1. **Rules**: Firebase console → Firestore Database → Rules → paste `firestore.rules` → Publish.
2. **Push alerts** (optional): upgrade to Blaze, then Project settings → Cloud Messaging → Web Push certificates → Generate key pair; put the key in `app/firebase-config.js` (`FB_VAPID`). Deploy functions from Google Cloud Shell:
   ```
   git clone https://github.com/the-ranch-hoops/the-ranch-hoops.github.io mvyb-hoops && cd mvyb-hoops
   npm --prefix functions install
   npx firebase-tools deploy --only functions --project mvyb-hoops
   ```
3. **Add a coach**: add their sign-in email to the list at the top of `firestore.rules` and publish the rules again.
