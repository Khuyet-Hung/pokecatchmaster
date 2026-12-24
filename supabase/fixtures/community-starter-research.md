# Community starter teams

Prepared for the user's request to replace all previous community content with 1–3 unrated teams per current boss. The seed contains two teams per boss, 152 posts covering 76 bosses.

## Sources

- Official game bootstrap, https://pokecatch-online.app/boot.js
- Official game build f62bce8f30, https://pokecatch-online.app/bundle/app.f62bce8f30.js
- Local boss catalogue, tools/community-reference.js, and Pokédex snapshot, extension/pokedex-reference.js, from that same build.

Only public data literals were read. The browser game's code was not executed by the generator. Other Pokémon games' competitive sets, items and abilities were not imported.

## Selection

The game's LegendZones.ELITE_TIPS contains ordered candidate lists for most bosses. The specific MEGA_ZONES.tips list takes precedence for Mega Legendary encounters. Alternate Genesect drives use their base boss's list when there is no distinct list. Arceus has no entry in this table and uses the fallback analysis.

For each boss the ordinary team takes six distinct non-Legendary, non-Mega species from the game's candidates. The upgraded team takes one non-Legendary Mega, one non-Mega Legendary or Mythical, and four ordinary species. A Mega and its base form are not duplicated in the same team. The boss's own species is excluded.

Where the game does not provide a Mega suggestion, the generator first considers Mega forms of suggested families and ranks them with a simplified expected damage × survival score. Remaining fallback slots use the same score. This uses the game's species stats, type chart, level-up/evolution-ancestor moves, blacklist, signature-power overrides, multihit expectation, accuracy curve, STAB, and the boss's burst move. The approximation follows the normal attack + counter + rage components of the game's counterParts calculation.

## Limits

These are starter recommendations, not six-Pokémon battle simulations or verified wins. The fallback omits status stacking, exact learnAll rescheduling/pruning, individual rank, shiny collection bonuses, tastes, regional availability and weather. Move names in notes are expected attack options, not an instruction to equip four moves. PokeCatch selects an attack automatically. Arceus refers to the Normal-type catch encounter in the current catalogue.

Each post explicitly discloses that the lineup was generated from game data and has no player battle result. Titles are natural-sounding without fabricated first-person claims. Ratings and reports start empty.

## Deployment

replace-community-starter.sql is an explicit destructive replacement, separate from migrations. In one transaction it checks the current active boss count, deletes all community posts (cascading ratings and reports), clears community action history, then inserts the new posts under isolated fixture author IDs. Existing auth users, current device identity and boss catalogue are preserved.

community-starter.json stores each team and per-member reasoning. Rebuild with node tools/build-community-starter.cjs, or pass an already downloaded official bundle as the first argument. The PGlite test checks replacement, repeatability, coverage, team limits, no duplicate base/Mega species and zero ratings/reports.
