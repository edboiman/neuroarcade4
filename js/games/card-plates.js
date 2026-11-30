// Permanent art coordinates. Gameplay catalog reordering does not affect the illustrations.
const plates = [
  ["fox", "guard", "scout", "wolf", "rider", "golem", "owl", "giant", "bolt", "heal", "wisp", "knight", "lynx", "oak", "study", "storm", "drake", "warden", "inferno", "bloom"],
  ["phoenix", "leviathan", "stag", "eclipse", "squire", "moth", "wyrm", "spark", "oracle", "citadel", "griffin", "comet", "cinderimp", "ashhound", "kindler", "blazelancer", "firebrand", "volley", "pyrewitch", "magmabrute"],
  ["ignis", "pyrrha", "snowsentry", "rimeshield", "glacierguard", "frostlance", "tundrabear", "hoarfrost", "shatter", "avalanche", "boreas", "mossling", "seedkeeper", "rootcall", "verdant", "thornback", "packcaller", "wildgrowth", "wildrally", "eldertreant"],
  ["briarwitch", "moonherd", "oakheart", "galesprite", "familiar", "shards", "staticburst", "scholar", "lash", "stormadept", "skyserpent", "tempest", "aeris", "acolyte", "lumensquire", "sanctumhealer", "halostrike", "aegis", "sunward", "daybreak"],
  ["nova", "champion", "sanctuary", "aurelia", "gloomspore", "duskbat", "bogspider", "cryptcrawler", "bargain", "siphon", "nightstalker", "soulreaver", "darkpact", "miasma", "barrowlich", "colossus", "morvane", "cinderheart", "rimeheart", "thornmother"],
  ["archon", "seraph", "hollowking", "gull", "tidecrab", "riptide", "reefwarden", "sprayeel", "tidalsurge", "brinescout", "kelpguard", "pearldiver", "undertow", "tidecaller", "mistsiren", "whirlpool", "abyssquid", "maelstrom", "coralcolossus", "nerissa"],
  ["thalassa", "flickerimp", "twinblade", "smokeassassin", "cindertotem", "ravager", "kaz", "frostbite", "glacialshell", "icewarden", "rimeelem", "blizzard", "prowler", "grovetender", "briarlurker", "overgrowth", "antlers", "hush", "forkedbolt", "runescribe"],
  ["arcweaver", "djinn", "quillon", "purifier", "vigil", "beacon", "lightward", "twinsun", "cutthroat", "nightmantle", "whisperer", "banshee", "hollowassassin", "velkyra", "krakenmaw", "twinfang", "veilmother", "codex", "glacius", "architect"],
];
export const portraits = new Map(plates.flatMap((ids, sheet) => ids.map((id, cell) => [id, {sheet, cell}])));
