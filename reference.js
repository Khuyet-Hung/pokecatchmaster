// Minimal reference facts (not a game asset or full database). Live game asset parsing overrides supported configuration.
// Derived from the community's technical reference dated 2026-12-10; source documented in README.
(function(root){root.MegaReference={
  "raid": [
    {
      "key": "pidgeotite",
      "megaId": 70181,
      "baseId": 18,
      "name": "Mega Pidgeot",
      "stone": "Pidgeotite",
      "chapter": 1,
      "region": "Kanto",
      "location": "Kanto Route 1",
      "weather": "Gale",
      "shinyOnly": false,
      "dropRate": 0.03
    },
    {
      "key": "slowbronite",
      "megaId": 70801,
      "baseId": 80,
      "name": "Mega Slowbro",
      "stone": "Slowbronite",
      "chapter": 5,
      "region": "Kanto",
      "location": "Kanto Routes 12–13",
      "weather": "Rain",
      "shinyOnly": false,
      "dropRate": 0.03
    },
    {
      "key": "gyaradosite",
      "megaId": 71301,
      "baseId": 130,
      "name": "Mega Gyarados",
      "stone": "Gyaradosite",
      "chapter": 21,
      "region": "Johto",
      "location": "Lake of Rage",
      "weather": "Storm",
      "shinyOnly": false,
      "dropRate": 0.03
    },
    {
      "key": "manectite",
      "megaId": 73101,
      "baseId": 310,
      "name": "Mega Manectric",
      "stone": "Manectite",
      "chapter": 34,
      "region": "Hoenn",
      "location": "Hoenn Route 110",
      "weather": "Storm",
      "shinyOnly": false,
      "dropRate": 0.03
    },
    {
      "key": "altarianite",
      "megaId": 73341,
      "baseId": 334,
      "name": "Mega Altaria",
      "stone": "Altarianite",
      "chapter": 36,
      "region": "Hoenn",
      "location": "Hoenn Route 114",
      "weather": "Gale",
      "shinyOnly": false,
      "dropRate": 0.03
    },
    {
      "key": "absolite",
      "megaId": 73591,
      "baseId": 359,
      "name": "Mega Absol",
      "stone": "Absolite",
      "chapter": 38,
      "region": "Hoenn",
      "location": "Hoenn Route 120",
      "weather": "Storm",
      "shinyOnly": false,
      "dropRate": 0.03
    },
    {
      "key": "glalitite",
      "megaId": 73621,
      "baseId": 362,
      "name": "Mega Glalie",
      "stone": "Glalitite",
      "chapter": 39,
      "region": "Hoenn",
      "location": "Mt. Pyre Summit",
      "weather": "Snow",
      "shinyOnly": false,
      "dropRate": 0.03
    },
    {
      "key": "sharpedonite",
      "megaId": 73191,
      "baseId": 319,
      "name": "Mega Sharpedo",
      "stone": "Sharpedonite",
      "chapter": 40,
      "region": "Hoenn",
      "location": "Hoenn Route 124",
      "weather": "Rain",
      "shinyOnly": false,
      "dropRate": 0.03
    },
    {
      "key": "abomasite",
      "megaId": 74601,
      "baseId": 460,
      "name": "Mega Abomasnow",
      "stone": "Abomasite",
      "chapter": 56,
      "region": "Sinnoh",
      "location": "Sinnoh Route 216",
      "weather": "Blizzard",
      "shinyOnly": false,
      "dropRate": 0.03
    },
    {
      "key": "lucarionite",
      "megaId": 74481,
      "baseId": 448,
      "name": "Mega Lucario",
      "stone": "Lucarionite",
      "chapter": 90,
      "region": "Kalos",
      "location": "Tower of Mastery",
      "weather": "Any weather",
      "shinyOnly": true,
      "dropRate": 1
    }
  ],
  "loop": [
    {
      "key": "venusaurite",
      "megaId": 70031,
      "baseId": 3,
      "name": "Mega Venusaur",
      "stone": "Venusaurite",
      "kind": "wild",
      "condition": "any",
      "rate": 0.01,
      "locations": [
        {
          "chapter": 1,
          "region": "Kanto",
          "place": "Viridian Forest",
          "condition": "day"
        },
        {
          "chapter": 8,
          "region": "Kanto",
          "place": "Viridian Forest",
          "condition": "day"
        }
      ],
      "team": ""
    },
    {
      "key": "charizardite-x",
      "megaId": 70061,
      "baseId": 6,
      "name": "Mega Charizard X",
      "stone": "Charizardite X",
      "kind": "wild",
      "condition": "night",
      "rate": 0.01,
      "locations": [
        {
          "chapter": 2,
          "region": "Kanto",
          "place": "Route 3",
          "condition": "night"
        },
        {
          "chapter": 4,
          "region": "Kanto",
          "place": "Route 9",
          "condition": "night"
        }
      ],
      "team": ""
    },
    {
      "key": "charizardite-y",
      "megaId": 70062,
      "baseId": 6,
      "name": "Mega Charizard Y",
      "stone": "Charizardite Y",
      "kind": "wild",
      "condition": "night",
      "rate": 0.01,
      "locations": [
        {
          "chapter": 2,
          "region": "Kanto",
          "place": "Route 3",
          "condition": "night"
        },
        {
          "chapter": 4,
          "region": "Kanto",
          "place": "Route 9",
          "condition": "night"
        }
      ],
      "team": ""
    },
    {
      "key": "blastoisinite",
      "megaId": 70091,
      "baseId": 9,
      "name": "Mega Blastoise",
      "stone": "Blastoisinite",
      "kind": "wild",
      "condition": "rain",
      "rate": 0.01,
      "locations": [
        {
          "chapter": 1,
          "region": "Kanto",
          "place": "Route 1",
          "condition": "rain"
        },
        {
          "chapter": 2,
          "region": "Kanto",
          "place": "Nugget Bridge",
          "condition": "rain"
        },
        {
          "chapter": 8,
          "region": "Kanto",
          "place": "Route 1",
          "condition": "rain"
        }
      ],
      "team": ""
    },
    {
      "key": "beedrillite",
      "megaId": 70151,
      "baseId": 15,
      "name": "Mega Beedrill",
      "stone": "Beedrillite",
      "kind": "wild",
      "condition": "day",
      "rate": 0.01,
      "locations": [
        {
          "chapter": 1,
          "region": "Kanto",
          "place": "Viridian Forest",
          "condition": "day"
        },
        {
          "chapter": 8,
          "region": "Kanto",
          "place": "Viridian Forest",
          "condition": "day"
        }
      ],
      "team": ""
    },
    {
      "key": "gengarite",
      "megaId": 70941,
      "baseId": 94,
      "name": "Mega Gengar",
      "stone": "Gengarite",
      "kind": "spot",
      "condition": "any",
      "rate": 0.01,
      "locations": [
        {
          "chapter": 5,
          "region": "Kanto",
          "place": "Pokémon Tower",
          "condition": "any"
        }
      ],
      "team": "Gengar"
    },
    {
      "key": "pinsirite",
      "megaId": 71271,
      "baseId": 127,
      "name": "Mega Pinsir",
      "stone": "Pinsirite",
      "kind": "wild",
      "condition": "day",
      "rate": 0.03,
      "locations": [
        {
          "chapter": 5,
          "region": "Kanto",
          "place": "Safari Zone",
          "condition": "day"
        },
        {
          "chapter": 18,
          "region": "Johto",
          "place": "National Park",
          "condition": "day"
        },
        {
          "chapter": 39,
          "region": "Hoenn",
          "place": "Safari Zone",
          "condition": "day"
        }
      ],
      "team": ""
    },
    {
      "key": "ampharosite",
      "megaId": 71811,
      "baseId": 181,
      "name": "Mega Ampharos",
      "stone": "Ampharosite",
      "kind": "spot",
      "condition": "any",
      "rate": 0.01,
      "locations": [
        {
          "chapter": 20,
          "region": "Johto",
          "place": "Glitter Lighthouse",
          "condition": "any"
        }
      ],
      "team": "Ampharos"
    },
    {
      "key": "scizorite",
      "megaId": 72121,
      "baseId": 212,
      "name": "Mega Scizor",
      "stone": "Scizorite",
      "kind": "wild",
      "condition": "day",
      "rate": 0.03,
      "locations": [
        {
          "chapter": 18,
          "region": "Johto",
          "place": "National Park",
          "condition": "day"
        }
      ],
      "team": ""
    },
    {
      "key": "heracronite",
      "megaId": 72141,
      "baseId": 214,
      "name": "Mega Heracross",
      "stone": "Heracronite",
      "kind": "wild",
      "condition": "day",
      "rate": 0.03,
      "locations": [
        {
          "chapter": 16,
          "region": "Johto",
          "place": "Route 33",
          "condition": "day"
        },
        {
          "chapter": 21,
          "region": "Johto",
          "place": "Route 42",
          "condition": "day"
        }
      ],
      "team": ""
    },
    {
      "key": "houndoominite",
      "megaId": 72291,
      "baseId": 229,
      "name": "Mega Houndoom",
      "stone": "Houndoominite",
      "kind": "wild",
      "condition": "night",
      "rate": 0.015,
      "locations": [
        {
          "chapter": 53,
          "region": "Sinnoh",
          "place": "Route 214",
          "condition": "night"
        },
        {
          "chapter": 53,
          "region": "Sinnoh",
          "place": "Valor Lakefront",
          "condition": "night"
        },
        {
          "chapter": 89,
          "region": "Kalos",
          "place": "Route 10",
          "condition": "night"
        },
        {
          "chapter": 89,
          "region": "Kalos",
          "place": "Route 11",
          "condition": "night"
        },
        {
          "chapter": 91,
          "region": "Kalos",
          "place": "Route 13",
          "condition": "night"
        },
        {
          "chapter": 91,
          "region": "Kalos",
          "place": "Route 13 (north)",
          "condition": "night"
        },
        {
          "chapter": 93,
          "region": "Kalos",
          "place": "Route 16",
          "condition": "night"
        },
        {
          "chapter": 96,
          "region": "Kalos",
          "place": "Route 21",
          "condition": "night"
        }
      ],
      "team": ""
    },
    {
      "key": "tyranitarite",
      "megaId": 72481,
      "baseId": 248,
      "name": "Mega Tyranitar",
      "stone": "Tyranitarite",
      "kind": "wild",
      "condition": "any",
      "rate": 0.03,
      "locations": [
        {
          "chapter": 31,
          "region": "Johto",
          "place": "Mt. Silver",
          "condition": "any"
        },
        {
          "chapter": 31,
          "region": "Johto",
          "place": "Summit",
          "condition": "any"
        },
        {
          "chapter": 84,
          "region": "Unova",
          "place": "Route 15",
          "condition": "any"
        },
        {
          "chapter": 95,
          "region": "Kalos",
          "place": "Route 18",
          "condition": "night"
        },
        {
          "chapter": 102,
          "region": "Kalos",
          "place": "Friend Safari",
          "condition": "night"
        }
      ],
      "team": ""
    },
    {
      "key": "sceptilite",
      "megaId": 72541,
      "baseId": 254,
      "name": "Mega Sceptile",
      "stone": "Sceptilite",
      "kind": "wild",
      "condition": "any",
      "rate": 0.01,
      "locations": [
        {
          "chapter": 32,
          "region": "Hoenn",
          "place": "Route 101",
          "condition": "day"
        },
        {
          "chapter": 38,
          "region": "Hoenn",
          "place": "Route 119",
          "condition": "day"
        }
      ],
      "team": ""
    },
    {
      "key": "blazikenite",
      "megaId": 72571,
      "baseId": 257,
      "name": "Mega Blaziken",
      "stone": "Blazikenite",
      "kind": "wild",
      "condition": "night",
      "rate": 0.01,
      "locations": [
        {
          "chapter": 32,
          "region": "Hoenn",
          "place": "Routes 102-103",
          "condition": "night"
        }
      ],
      "team": ""
    },
    {
      "key": "swampertite",
      "megaId": 72601,
      "baseId": 260,
      "name": "Mega Swampert",
      "stone": "Swampertite",
      "kind": "wild",
      "condition": "rain",
      "rate": 0.01,
      "locations": [
        {
          "chapter": 32,
          "region": "Hoenn",
          "place": "Route 104",
          "condition": "rain"
        },
        {
          "chapter": 37,
          "region": "Hoenn",
          "place": "Route 104",
          "condition": "rain"
        }
      ],
      "team": ""
    },
    {
      "key": "mawilite",
      "megaId": 73031,
      "baseId": 303,
      "name": "Mega Mawile",
      "stone": "Mawilite",
      "kind": "wild",
      "condition": "any",
      "rate": 0.03,
      "locations": [
        {
          "chapter": 33,
          "region": "Hoenn",
          "place": "Granite Cave",
          "condition": "any"
        },
        {
          "chapter": 42,
          "region": "Hoenn",
          "place": "Cave of Origin",
          "condition": "any"
        },
        {
          "chapter": 43,
          "region": "Hoenn",
          "place": "Victory Road",
          "condition": "any"
        },
        {
          "chapter": 88,
          "region": "Kalos",
          "place": "Glittering Cave",
          "condition": "any"
        },
        {
          "chapter": 102,
          "region": "Kalos",
          "place": "Friend Safari",
          "condition": "night"
        }
      ],
      "team": ""
    },
    {
      "key": "aggronite",
      "megaId": 73061,
      "baseId": 306,
      "name": "Mega Aggron",
      "stone": "Aggronite",
      "kind": "wild",
      "condition": "any",
      "rate": 0.01,
      "locations": [
        {
          "chapter": 33,
          "region": "Hoenn",
          "place": "Granite Cave",
          "condition": "any"
        }
      ],
      "team": ""
    },
    {
      "key": "medichamite",
      "megaId": 73081,
      "baseId": 308,
      "name": "Mega Medicham",
      "stone": "Medichamite",
      "kind": "spot",
      "condition": "fog",
      "rate": 0.01,
      "locations": [
        {
          "chapter": 39,
          "region": "Hoenn",
          "place": "Mt. Pyre Summit",
          "condition": "fog"
        }
      ],
      "team": "Medicham"
    },
    {
      "key": "cameruptite",
      "megaId": 73231,
      "baseId": 323,
      "name": "Mega Camerupt",
      "stone": "Cameruptite",
      "kind": "spot",
      "condition": "sun",
      "rate": 0.01,
      "locations": [
        {
          "chapter": 35,
          "region": "Hoenn",
          "place": "Route 112",
          "condition": "sun"
        }
      ],
      "team": "Camerupt"
    },
    {
      "key": "banettite",
      "megaId": 73541,
      "baseId": 354,
      "name": "Mega Banette",
      "stone": "Banettite",
      "kind": "spot",
      "condition": "night",
      "rate": 0.01,
      "locations": [
        {
          "chapter": 39,
          "region": "Hoenn",
          "place": "Mt. Pyre Summit",
          "condition": "night"
        }
      ],
      "team": "Banette"
    },
    {
      "key": "lopunnite",
      "megaId": 74281,
      "baseId": 428,
      "name": "Mega Lopunny",
      "stone": "Lopunnite",
      "kind": "wild",
      "condition": "any",
      "rate": 0.01,
      "locations": [
        {
          "chapter": 50,
          "region": "Sinnoh",
          "place": "Floaroma Meadow",
          "condition": "any"
        },
        {
          "chapter": 51,
          "region": "Sinnoh",
          "place": "Amity Square",
          "condition": "any"
        }
      ],
      "team": ""
    },
    {
      "key": "galladite",
      "megaId": 74751,
      "baseId": 475,
      "name": "Mega Gallade",
      "stone": "Galladite",
      "kind": "spot",
      "condition": "any",
      "rate": 0.01,
      "locations": [
        {
          "chapter": 52,
          "region": "Sinnoh",
          "place": "Route 209",
          "condition": "any"
        }
      ],
      "team": "Gallade + Gardevoir"
    }
  ],
  "legendary": [
    {
      "rank": 1,
      "name": "Mega Mewtwo X",
      "megaId": 71501,
      "baseId": 150,
      "stone": "Mewtwonite X",
      "location": "Cerulean Cave",
      "types": [
        "psychic",
        "fighting"
      ],
      "weather": "Any weather",
      "previewDate": "2027-01-26"
    },
    {
      "rank": 2,
      "name": "Mega Latias",
      "megaId": 73801,
      "baseId": 380,
      "stone": "Latiasite",
      "location": "Southern Island",
      "types": [
        "dragon",
        "psychic"
      ],
      "weather": "Breeze",
      "previewDate": "2027-02-02"
    },
    {
      "rank": 3,
      "name": "Primal Kyogre",
      "megaId": 73821,
      "baseId": 382,
      "stone": "Blue Orb",
      "location": "Cave of Origin",
      "types": [
        "water"
      ],
      "weather": "Storm",
      "previewDate": "2026-12-15"
    },
    {
      "rank": 4,
      "name": "Mega Diancie",
      "megaId": 77191,
      "baseId": 719,
      "stone": "Diancite",
      "location": "Reflection Cave",
      "types": [
        "rock",
        "fairy"
      ],
      "weather": "Any weather",
      "previewDate": "2026-12-22"
    },
    {
      "rank": 5,
      "name": "Mega Mewtwo Y",
      "megaId": 71502,
      "baseId": 150,
      "stone": "Mewtwonite Y",
      "location": "Cerulean Cave",
      "types": [
        "psychic"
      ],
      "weather": "Any weather",
      "previewDate": "2026-12-29"
    },
    {
      "rank": 6,
      "name": "Mega Rayquaza",
      "megaId": 73841,
      "baseId": 384,
      "stone": "Meteorite",
      "location": "Sky Pillar",
      "types": [
        "dragon",
        "flying"
      ],
      "weather": "Gale",
      "previewDate": "2027-01-05"
    },
    {
      "rank": 7,
      "name": "Mega Latios",
      "megaId": 73811,
      "baseId": 381,
      "stone": "Latiosite",
      "location": "Southern Island",
      "types": [
        "dragon",
        "psychic"
      ],
      "weather": "Breeze",
      "previewDate": "2027-01-12"
    },
    {
      "rank": 8,
      "name": "Primal Groudon",
      "megaId": 73831,
      "baseId": 383,
      "stone": "Red Orb",
      "location": "Cave of Origin",
      "types": [
        "ground",
        "fire"
      ],
      "weather": "Sun",
      "previewDate": "2027-01-19"
    }
  ],
  "stones": [
    {"key":"venusaurite","megaId":70031,"baseId":3,"name":"Mega Venusaur","stone":"Venusaurite","types":["grass","poison"],"source":"story"},
    {"key":"charizardite-x","megaId":70061,"baseId":6,"name":"Mega Charizard X","stone":"Charizardite X","types":["fire","dragon"],"source":"story"},
    {"key":"charizardite-y","megaId":70062,"baseId":6,"name":"Mega Charizard Y","stone":"Charizardite Y","types":["fire","flying"],"source":"story"},
    {"key":"blastoisinite","megaId":70091,"baseId":9,"name":"Mega Blastoise","stone":"Blastoisinite","types":["water"],"source":"story"},
    {"key":"beedrillite","megaId":70151,"baseId":15,"name":"Mega Beedrill","stone":"Beedrillite","types":["bug","poison"],"source":"wild"},
    {"key":"pidgeotite","megaId":70181,"baseId":18,"name":"Mega Pidgeot","stone":"Pidgeotite","types":["normal","flying"],"source":"chapter_raid"},
    {"key":"alakazite","megaId":70651,"baseId":65,"name":"Mega Alakazam","stone":"Alakazite","types":["psychic"],"source":"casino"},
    {"key":"slowbronite","megaId":70801,"baseId":80,"name":"Mega Slowbro","stone":"Slowbronite","types":["water","psychic"],"source":"chapter_raid"},
    {"key":"gengarite","megaId":70941,"baseId":94,"name":"Mega Gengar","stone":"Gengarite","types":["ghost","poison"],"source":"spot"},
    {"key":"kangaskhanite","megaId":71151,"baseId":115,"name":"Mega Kangaskhan","stone":"Kangaskhanite","types":["normal"],"source":"milestone"},
    {"key":"pinsirite","megaId":71271,"baseId":127,"name":"Mega Pinsir","stone":"Pinsirite","types":["bug","flying"],"source":"wild"},
    {"key":"gyaradosite","megaId":71301,"baseId":130,"name":"Mega Gyarados","stone":"Gyaradosite","types":["water","dark"],"source":"chapter_raid"},
    {"key":"aerodactylite","megaId":71421,"baseId":142,"name":"Mega Aerodactyl","stone":"Aerodactylite","types":["rock","flying"],"source":"geode"},
    {"key":"ampharosite","megaId":71811,"baseId":181,"name":"Mega Ampharos","stone":"Ampharosite","types":["electric","dragon"],"source":"spot"},
    {"key":"steelixite","megaId":72081,"baseId":208,"name":"Mega Steelix","stone":"Steelixite","types":["steel","ground"],"source":"geode"},
    {"key":"scizorite","megaId":72121,"baseId":212,"name":"Mega Scizor","stone":"Scizorite","types":["bug","steel"],"source":"wild"},
    {"key":"heracronite","megaId":72141,"baseId":214,"name":"Mega Heracross","stone":"Heracronite","types":["bug","fighting"],"source":"wild"},
    {"key":"houndoominite","megaId":72291,"baseId":229,"name":"Mega Houndoom","stone":"Houndoominite","types":["dark","fire"],"source":"wild"},
    {"key":"tyranitarite","megaId":72481,"baseId":248,"name":"Mega Tyranitar","stone":"Tyranitarite","types":["rock","dark"],"source":"story"},
    {"key":"sceptilite","megaId":72541,"baseId":254,"name":"Mega Sceptile","stone":"Sceptilite","types":["grass","dragon"],"source":"wild"},
    {"key":"blazikenite","megaId":72571,"baseId":257,"name":"Mega Blaziken","stone":"Blazikenite","types":["fire","fighting"],"source":"wild"},
    {"key":"swampertite","megaId":72601,"baseId":260,"name":"Mega Swampert","stone":"Swampertite","types":["water","ground"],"source":"wild"},
    {"key":"gardevoirite","megaId":72821,"baseId":282,"name":"Mega Gardevoir","stone":"Gardevoirite","types":["psychic","fairy"],"source":"milestone"},
    {"key":"sablenite","megaId":73021,"baseId":302,"name":"Mega Sableye","stone":"Sablenite","types":["dark","ghost"],"source":"geode"},
    {"key":"mawilite","megaId":73031,"baseId":303,"name":"Mega Mawile","stone":"Mawilite","types":["steel","fairy"],"source":"story"},
    {"key":"aggronite","megaId":73061,"baseId":306,"name":"Mega Aggron","stone":"Aggronite","types":["steel"],"source":"wild"},
    {"key":"medichamite","megaId":73081,"baseId":308,"name":"Mega Medicham","stone":"Medichamite","types":["fighting","psychic"],"source":"spot"},
    {"key":"manectite","megaId":73101,"baseId":310,"name":"Mega Manectric","stone":"Manectite","types":["electric"],"source":"chapter_raid"},
    {"key":"sharpedonite","megaId":73191,"baseId":319,"name":"Mega Sharpedo","stone":"Sharpedonite","types":["water","dark"],"source":"chapter_raid"},
    {"key":"cameruptite","megaId":73231,"baseId":323,"name":"Mega Camerupt","stone":"Cameruptite","types":["fire","ground"],"source":"spot"},
    {"key":"altarianite","megaId":73341,"baseId":334,"name":"Mega Altaria","stone":"Altarianite","types":["dragon","fairy"],"source":"chapter_raid"},
    {"key":"banettite","megaId":73541,"baseId":354,"name":"Mega Banette","stone":"Banettite","types":["ghost"],"source":"spot"},
    {"key":"absolite","megaId":73591,"baseId":359,"name":"Mega Absol","stone":"Absolite","types":["dark"],"source":"chapter_raid"},
    {"key":"glalitite","megaId":73621,"baseId":362,"name":"Mega Glalie","stone":"Glalitite","types":["ice"],"source":"chapter_raid"},
    {"key":"salamencite","megaId":73731,"baseId":373,"name":"Mega Salamence","stone":"Salamencite","types":["dragon","flying"],"source":"milestone"},
    {"key":"metagrossite","megaId":73761,"baseId":376,"name":"Mega Metagross","stone":"Metagrossite","types":["steel","psychic"],"source":"milestone"},
    {"key":"lopunnite","megaId":74281,"baseId":428,"name":"Mega Lopunny","stone":"Lopunnite","types":["normal","fighting"],"source":"wild"},
    {"key":"garchompite","megaId":74451,"baseId":445,"name":"Mega Garchomp","stone":"Garchompite","types":["dragon","ground"],"source":"milestone"},
    {"key":"lucarionite","megaId":74481,"baseId":448,"name":"Mega Lucario","stone":"Lucarionite","types":["fighting","steel"],"source":"story"},
    {"key":"abomasite","megaId":74601,"baseId":460,"name":"Mega Abomasnow","stone":"Abomasite","types":["grass","ice"],"source":"chapter_raid"},
    {"key":"galladite","megaId":74751,"baseId":475,"name":"Mega Gallade","stone":"Galladite","types":["psychic","fighting"],"source":"spot"},
    {"key":"audinite","megaId":75311,"baseId":531,"name":"Mega Audino","stone":"Audinite","types":["normal","fairy"],"source":"milestone"}
  ],
  "reference": {
    "date": "2026-12-10",
    "build": "f4cf2d402b",
    "window": 0.075,
    "drop": 0.03,
    "shiny": 0.1
  }
};if(typeof module!=="undefined")module.exports=root.MegaReference;})(typeof globalThis!=="undefined"?globalThis:this);
