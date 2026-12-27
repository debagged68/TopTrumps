# Mini games and recurring marketing campaigns

The home page links directly to the featured mini game; the menu links to the full Mini Games hub at /miniquiz (legacy /play remains available). Each theme has its own public, free-to-play route at /play/<slug>. The site features one theme per week (Monday UTC); all launched themes remain available. This is a site rotation, not automatic social-media posting.

## Add a new theme

1. In lib/mini-games.json add a game with a URL-safe slug, title, tagline, description, cover, at least five unique canonical card IDs, at least six unique contenders including every answer (six are shown per question), a required card-ID to photo-key mapping, and six score verdicts (0 to 5).
2. Reuse the portraits mapped in lib/speaker-portraits.json. Add original character art via the existing artwork pipeline if a speaker does not already have art. Use eligible sourced cards; do not add unattributed or held quotes as scored questions.
3. Put a picture for every question in public/mini-games/. For licensed photos, include source, credit, license and license URL. For original generated visual jokes, use kind: "illustration" and an honest credit. Keep pictures free of speaker-identifying portraits or names. All question images are validated before a quiz can be built.
4. Run npm test and npm run build. The tests verify question IDs, eligibility, sources, contenders, score verdicts and rotation. New themes automatically appear in the hub and sitemap and participate in the weekly rotation.
5. Update campaign copy and append the stable tracking link to social posts: https://trumpthatquote.com/play/<slug>?utm_source=instagram&utm_medium=social&utm_campaign=<slug> (use tiktok, facebook or whatsapp as appropriate). Post the teaser without answers; invite players to share their score. The video's public watch page links directly to its mini game.

## Weekly campaign rotation (starting 21 December 2026)

| Theme | Sample hook | Instagram campaign URL |
| --- | --- | --- |
| Vegetable or Politician? | Real politicians. Real quotes. Real vegetables. Can you match them? | https://trumpthatquote.com/play/vegetable?utm_source=instagram&utm_medium=social&utm_campaign=vegetable |
| Animal Instincts | Politics is a zoo. Who said it? | https://trumpthatquote.com/play/animal-instincts?utm_source=instagram&utm_medium=social&utm_campaign=animal-instincts |
| Political Genius | They said it. Really. Can you identify all five? | https://trumpthatquote.com/play/political-genius?utm_source=instagram&utm_medium=social&utm_campaign=political-genius |
| The Ego Has Landed | Confidence levels: unprecedented. Who said it? | https://trumpthatquote.com/play/ego?utm_source=instagram&utm_medium=social&utm_campaign=ego |

Under the Influence is an editorial backlog theme: several existing drink-related lines have uncertain attribution. Add sufficient verified eligible cards before launching. No social posts have been scheduled or published.

## Measurement

The existing owner Player Stats dashboard reports quiz starts, completions, share actions and main game clicks (not unique players or confirmed shares), with attribution by campaign/source/player type. Untagged quiz events fall back to their game slug. Main-game unique player tracking is unchanged. The quiz is intentionally casual and free, with client-side scoring and no leaderboard, purchase, or sign-in requirement.
