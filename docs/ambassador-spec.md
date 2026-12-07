# MEDWEB 2027 Ambassador Programme: website spec (final, do not redesign)

## Constraints
- Existing site only. Extend existing forms/admin/auth patterns; no duplicate systems. Inspect only what you need.
- Firebase **Spark** plan: NO Cloud Functions, NO Firebase Storage (Blaze needed), no paid services. Deploy is via GitHub Actions: never commit, push or deploy.
- Visual style: match site; brand navy #0A1B3D, green #64AC37, gold #C9A94E. Beautiful, modern, mobile-first, multi-step wizard with progress bar; must not look generic/AI-made. Copy in English.
- Dates are admin-configurable (no hardcoding).

## Collections (names fixed)
- `ambApplications` (private; admin read). Doc id `app_<sha256(normalized WhatsApp)>`. Create-only for public.
- `ambApplicantKeys` doc id `email_<sha256(lowercase email)>`: created in the same batch; rules reject create if it already exists (one application per person).
- `ambBlacklist` doc id = sha256 of normalized email or WhatsApp. Public `get` only (no list); admin write. Submission is blocked with a polite message if either exists.
- `ambBallot` (public read; admin write): approved candidates, public fields only: candidateId, name, photo, universityId, universityName, departmentKey, departmentLabel, semester, pool (`leadership`|`gs`|`dept`), plan, active.
- `ambVotes` (private; admin read; create-only, never update/delete). One vote per POST (pool) per person. Doc id `vote_<electionId>_<pool>_<sha256(WhatsApp)>`; second doc `ambVoterKeys/email_<electionId>_<pool>_<sha256(email)>` in same batch; rules reject duplicates. Rules also require voting window open (read `ambConfig/election`).
- `ambConfig/election` (public read; admin write): applicationsOpen, applicationsClose, votingStart, votingEnd, whatsappGroups (array of exactly 3 {label, link}), resultsPublished, electionId.
- `ambUniMap` (public read; admin write): doc id = normalized key of a free-text university name (lowercase, strip punctuation and filler words like "the"/"university"/"of", collapse spaces) so spelling variants of one university resolve to one key via the helper below; fields: universityId (canonical id from the JSON or a custom id), label.
- `ambCustomUniversities` (public read; admin write): universities the admin adds from "Other" names; pickers merge these with the JSON list.
- `ambCounters/candidates` (admin only) for sequential candidate IDs.
- Normalize WhatsApp to E.164 (+92XXXXXXXXXX) accepting 03XX / 92XX / +92XX forms.

## Shared constants
- Universities: `pk-universities.json` (285 HEC-recognised; fields id, name, sortName, province, aliases). Campus = a university entry.
- `AMB_DEPARTMENTS`: Pharmacy, Medicine (MBBS), Dentistry (BDS), Physiotherapy (DPT), Nursing, Psychology, Public Health, Biosciences & Biotechnology, Allied Health Sciences / MLT, Bioinformatics & AI in Healthcare, Other (text). Same list in forms and voting.

## University picker (used in EVERY form: application, candidate, voter)
Searchable dropdown: search box on top (case-insensitive, matches name, aliases like NUST/IIUI/FAST, province; debounce), list alphabetical by sortName, scrollable. A fixed (sticky) "Other (not listed)" row stays pinned at the bottom, always visible, while names scroll above it. Choosing Other reveals a required text input (min 3 chars) saved as `universityOther` plus `universityOtherKey` (normalized key). Store universityId + universityName.
- **Typo-tolerant everywhere:** search tolerates spelling mistakes (e.g. "ibadaat", "ibaadat"): normalized token matching + Levenshtein distance <= 2 (small local helper, no heavy library).
- **Same university, different spelling = one university:** while typing in Other, show "Did you mean ...?" suggestions from the list, `ambCustomUniversities` and `ambUniMap` (fuzzy). If the normalized key exists in `ambUniMap` (or fuzzy-matches a list entry very closely), auto-resolve to that canonical university and store its universityId. Otherwise keep `universityOther` + key for the admin to map. Everything (filters, counts, voting, results) always uses the EFFECTIVE canonical universityId = universityId, else ambUniMap[key].universityId. Keyboard + mobile friendly; empty state "No match, choose Other".

## Application forms (role-wise; one `ambApplications` collection with `role`)
Landing page `/ambassador` shows 7 role cards; each opens a wizard. Common fields (all): fullName, gender (Female/Male; reason shown: "Used only to form balanced campus leadership teams"), city, university (picker), optional campus note, department (AMB_DEPARTMENTS), semester/year, WhatsApp, email, optional second choice (reveals that role's section), consents: joined at least one of MEDWEB's WhatsApp groups (3 join buttons from `whatsappGroups`; required checkbox), volunteer agreement accepted (unpaid volunteer, code of conduct), accuracy declaration, optional consent to show name/photo on website.

| Form | Role | Decision | Extra fields |
|---|---|---|---|
| A | Campus Leadership (President / VP) | campus voting | photo (required), plan (max 700 chars), experience, reach estimate (<50, 50-200, 200-500, 500+), checkbox: "If I am not elected, make me a General Ambassador" |
| B | Campus General Secretary | campus voting | photo, plan, records/communication experience, same fallback checkbox |
| C | Department Head | voting inside department | photo, plan, same fallback checkbox |
| D | General / Campus Ambassador | checklist approval | type (General/Campus), activities of interest (multi), weekly hours |
| E | Media & Design | review + short task | role type (photographer/video editor/graphic designer), portfolio link, tools |
| F | Content Writer | review + short task | writing sample (max 150 words), languages |
| G | Social Media Head | review + short task | experience, accounts managed, 3 ideas |

Forms A, B, C only ("leadership posts"):
- Required Yes/No: "Are you currently an ambassador, representative or office-bearer of any other platform/organisation?" Yes = application is saved with status `rejected_other_platform`, user sees a polite message that leadership candidates must not hold a post elsewhere. No = continue.
- Required declaration: "I confirm I do not hold an ambassador/representative post with any other platform. If this is found false, my candidacy will be cancelled and I may be barred from future MEDWEB programmes."
- Photo upload (JPEG/PNG, client-side resize to max 512px, JPEG q~0.8, target <=80 KB, stored as data URL in the doc; if the site already has an upload mechanism that works on Spark, reuse it). Show beside the field this reason text:
  > **Why we ask for your photo.** On the voting page, voters choose their candidate by recognising a face and name they know on campus. A clear photo prevents mix-ups between similar names. We understand some candidates, especially women, may feel hesitant: please upload any simple, formal photo you are comfortable with (a scarf/hijab or cultural dress is perfectly fine). Your photo is used only on the MEDWEB ballot, is not shown anywhere else without your permission, and is removed from the ballot after results unless you are elected and agreed to public display.
- Applications open/close from config; outside the window show "Applications are closed/opening on ...".
- WhatsApp notice (shown on the consent step AND on the success screen, with the 3 group buttons): "Already joined one of our groups? You can ignore this. If you have not joined, your application will be rejected."
- Success screen: reference number + the 3 group buttons + the notice above.

## Admin panel (reuse existing admin auth/layout)
1. **Applications**: table with filters (role, university, department, status), search, detail drawer, edit, CSV export. Statuses: received, verified, approved, rejected, rejected_other_platform, blacklisted. Actions: approve, reject (reason), "Reject & blacklist" (writes hashed email + WhatsApp to `ambBlacklist`).
2. **Gate checklist** (forms A-C, all ticks required before ballot approval): eligible semester, details complete and plausible, not an ambassador elsewhere (declaration checked), joined WhatsApp group, plan acceptable, no earlier violation. Approve creates the `ambBallot` doc with candidateId `MW-CAN-0001` style (transaction on `ambCounters/candidates`).
3. **Universities & Other names**: groups every free-text `universityOther` (applications and votes) by normalized key + fuzzy clustering, shows counts per group, lets the admin map a group to a canonical university (or add a new one to `ambCustomUniversities`) in one click; writes `ambUniMap`. Also a summary table "ambassadors/applicants per university" (by effective canonical id); the Applications filter by university uses the same effective id.
4. **Election settings**: all `ambConfig/election` fields (including the 3 WhatsApp groups); "Clear non-winner ballot photos" action (after results).
5. **Results**: see voting rules below.

## Voting page `/vote`
Public, `noindex`. Interactive flow:
1. **Campus step** (small): voter picks their university with UniversitySelect (typed Other names resolve through `ambUniMap`/fuzzy) and, for the Department Head tab, their department. Needed so only candidates of their own campus are shown.
2. **Candidate grid** with tabs: Campus Leadership, General Secretary, Department Head. Shows only `ambBallot` candidates of that university (department-filtered for the Department tab). Card front: large photo, name, candidate ID, department; small "Read plan" link (modal); search by ID/name.
3. **Flip to vote:** clicking a card flips it (smooth 3D CSS flip, one card flipped at a time, mobile-friendly, `prefers-reduced-motion` fallback = modal). Card back = the vote form: voter name, WhatsApp number, email, semester; university and department shown read-only from step 1; details prefilled for later votes in the same session. Below it the WhatsApp notice with the 3 group join buttons from `whatsappGroups` and the text: **"Already joined one of our groups? You can ignore this. If you have not joined, your vote will be rejected."** plus a required checkbox "I have joined a MEDWEB WhatsApp group". Buttons: Submit vote / Back.
4. Submit writes the vote (batch with key doc); the card shows "Vote recorded" and the tab marks that post as done; thank-you message when all available posts are voted or the voter leaves.
- One vote per post per WhatsApp number and per email per election (doc ids + rules). Votes cannot be edited. Voting only inside votingStart-votingEnd.
- Voter whose university has no candidates sees a polite message. No live results, no vote counts shown publicly.

## Counting rules (admin Results screen)
- Admin pastes/uploads the member numbers of all 3 WhatsApp groups (union); normalize and mark each vote verified if the voter number is in ANY of the groups.
- Reject automatically: voter effective university != candidate university (campus-only; use effective canonical ids), number not in group, duplicates, outside window. Show per-reason counts.
- Count verified votes per candidate. President = top leadership candidate; VP = next highest candidate of the OPPOSITE gender (gender from the private application); if none, next highest. GS = top GS. Department Head = top per department.
- Tie: more distinct departments among verified voters, else flag "CEO decision". Single candidate = appointed without vote.
- Show hourly vote counts to spot suspicious spikes. Never expose voter phone/email publicly. CSV export. `resultsPublished` toggle shows winners (name, photo, ID, post) on a public results page.

## Security rules
Update `firestore.rules` for every collection above: private collections admin-read; public create only with field validation (types, lengths, no admin fields); ballot/config/ambUniMap/ambCustomUniversities public read, admin write; blacklist get-only. Explain how rules are deployed in this repo.
