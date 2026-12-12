# Story log

## Upload procedure (Metricool → YouTube) – tested 2026-12-08

1. Compress the render for upload:
   `ffmpeg -y -i out/<id>.mp4 -c:v libx264 -preset veryfast -crf 24 -c:a aac -b:a 128k -movflags +faststart videos/<id>.mp4`
2. Commit `videos/<id>.mp4`, `stories/<id>.json` and the updated `stories.md`, then push to `main`.
   Metricool fetches the file from the raw GitHub URL (GitHub Pages is NOT needed):
   `https://raw.githubusercontent.com/Lucaha200/story-videos/main/videos/<id>.mp4`
   Wait until `curl -sI` on that URL returns 200 before scheduling (raw can lag a few seconds after a push).
3. Metricool brand: blogId `8677893` (timezone Europe/Berlin, YouTube channel linked).
   Call `createScheduledPost` with `draft: false`, `autoPublish: true`, providers `[{"network":"youtube"}]`,
   `media: [<raw url>]`, `text` = description, `publicationDate {dateTime, timezone:"Europe/Berlin"}` and
   `youtubeData: {title, type:"short", privacy:<see below>, tags, category:"FILM_ANIMATION", madeForKids:false, isAiGeneratedContent:false}`.
   **TikTok too (since 2026-12-09, account "Roblox-Storys" connected in Metricool):** the same call posts to both –
   providers `[{"network":"youtube"},{"network":"tiktok"}]` and add
   `tiktokData: {title: <the YouTube title without hashtags>, privacyOption:"PUBLIC_TO_EVERYONE", disableComment:false,
   disableDuet:false, disableStitch:false, autoAddMusic:false, commercialContentThirdParty:false, commercialContentOwnBrand:false, isAigc:true}`
   (isAigc = TikTok's AI-generated-content label, required for our videos). The TikTok caption is `text`, so write
   `text` for both: 1–2 short hook sentences + question + hashtags `#roblox #robloxstory #inthistown #fyp #funny #animation`
   (no #shorts). If TikTok rejects the post, schedule YouTube alone and report the TikTok error.
   Metricool copies the file to its own storage, so the post keeps working.
4. Times: video 1 at 17:00, video 2 at 17:20 Europe/Berlin on the day of the run. If a time has already passed,
   use the next free quarter hour.

**Privacy: `public`** (owner decided on 2026-12-09: upload everything publicly).

## Used stories (never reuse a rule; check genre/ending of the last two before picking)

| date | id | rule | title | status | genre | ending | series |
|---|---|---|---|---|---|---|---|
| 2026-12-08 | words-left | a number above your head shows how many words you have left | In this town, everyone has a limited number of words | scheduled 2026-12-08 17:00, private (first test) | heartfelt | happy twist | – |
| 2026-12-08 | sad-rain | it only rains on people who are sad (a little cloud follows you) | In this town, it only rains on people who are sad | re-rendered in improved HQ look (sad-rain-hq.mp4), published 2026-12-08 15:20 private, then DELETED by the owner | heartfelt | happy twist | – |
| 2026-12-08 | streetlights-part1 | if you are outside when the streetlights turn on, you disappear | In this town, you must be inside before the streetlights turn on (Part 1) | extra video (HQ look, new animation), uploaded 2026-12-08 ~17:05, private | mystery | cliffhanger | Part 1 (part2_pending) – Part 2 must reuse ME/MAX/MOM looks and the night/lamp setup from examples/streetlights-part1.Story.tsx |
| 2026-12-09 | lie-counter | every lie puts a number over your head, at 10 you explode into confetti | In this town, every lie puts a number over your head | test video (35 s, PC render), not uploaded | comedy (family chaos) | funny punchline | – |
| 2026-12-09 | laugh-balloons | every laugh makes a balloon pop out of your mouth | In this town, every laugh makes a balloon pop out of your mouth | long-form reference (97 s, PC render), approved by owner, uploaded 2026-12-09 ~04:20 public | comedy (absurd rule) | wholesome twist | – |
| 2026-12-09 | wrist-death | you're born with your soulmate's name on your wrist – mine says DEATH, and "nobody with Death on their wrist ever lived to 16" (owner's idea) | In this world, your soulmate's name is on your wrist. Mine says DEATH | scheduled 2026-12-09 17:00, public, YouTube Short + TikTok (99 s, cloud render) | comedy (doom-prophecy panic, overprotective friend) | funny punchline (soulmate = chihuahua named Death; "I was the first one who ever had it") | – (loop: last line "…because in this world" → first line; last shot = wrist close-up like shot 0) |
| 2026-12-10 | drawings-alive | whatever you draw comes to life (owner-planned idea from the dashboard) – I'm the worst artist, my stick figure dog Scribbles escapes the art show | In this town, whatever you draw comes to life | scheduled 2026-12-10 17:00, public, YouTube Short + TikTok (100 s, cloud render) | comedy (superpower gone wrong / chase) | chaotic consequence (I draw a stick-figure ME to lure the dog; stick-me never leaves, does my homework, "Mom says he's the better son") | – (loop: last shot = stick-me drawing a new dog on the easel → shot 0, Scribbles jumping out of the paper) |
| 2026-12-11 | burp-thunder | every burp is as loud as thunder (owner-planned dashboard idea) – Theo burps at the winter concert (wig flies off, soda ban), then a bear raids our school camping trip | In this town, every burp is as loud as thunder | scheduled 2026-12-11 17:00, public, YouTube Short + TikTok (101 s, cloud render) | comedy (embarrassing rule / camping adventure) | wholesome twist (Theo's banned burp scares the bear away; principal calls him a hero, buys him soda, he's the official town bear alarm and burps "on purpose" at the spring concert) | – (loop: last shots = Theo burping on stage with shockwave, like shot 0) |
| 2026-12-11 | sneeze-teleport | every time you sneeze, you teleport (owner-planned dashboard idea) – Kai is allergic to everything; his math-test sneeze lands him on the principal's lap and the school gets locked down | In this town, every time you sneeze, you teleport | scheduled 2026-12-11 17:20, public, YouTube Short + TikTok (95 s, cloud render) | comedy (school chaos / escape) | funny punchline (pepper sneeze teleports us out of the locked school; a snowflake makes Kai sneeze again – now we're stuck in Hawaii, "best mistake he ever made") | – (loop: last shot = Kai about to sneeze again on the beach → shot 0 sneeze-teleport) |
| 2026-12-12 | walking-backwards | walking backwards is illegal (owner-planned dashboard idea) – my little brother Benny can only moonwalk; Officer Plunk gives him a third strike, plans fail (backwards shoes → fountain, mirror → 10 tickets for me, carrying him → my back), Benny moonwalks at the Mayor's Dance Battle | In this town, walking backwards is illegal | scheduled 2026-12-12 17:00, public, YouTube Short + TikTok (97 s, cloud render) | comedy (rivalry / "forbidden thing" vs. the police and the mayor) | chaotic consequence (Benny wins, wishes backwards legal, now the whole town walks backwards and walking FORWARDS is illegal – I get the first ticket) | – (loop: last line "in this town, walking forwards is illegal" → first line; last shot = Benny moonwalking like shot 0) |
| 2026-12-12 | pets-talk-once | pets can talk, but only one sentence a year (owner-planned dashboard idea) – Poppy and I broke Grandma's vase and glued it with chewing gum; our dog Waffles saw everything and Grandma comes for Christmas dinner; plans fail (bacon bribe, flashcards → asleep, garage → back through the cat flap in a Santa hat) | In this town, pets can talk – but only once a year | scheduled 2026-12-12 17:20, public, YouTube Short + TikTok (93 s, cloud render) | comedy (family chaos / Christmas dinner) | funny punchline (Waffles wastes his sentence on "Can I have more bacon?", Grandma's cat Duchess snitches – but Grandma always hated the vase and pays us ten dollars each; Duchess gets nothing) | – (loop: closing question "What would your pet say with one sentence?" → first line) |
