import { cryptoRandomInt } from './browser';
import { splitUnicodeGraphemes } from './puzzleExportHelpers';

export type WordDifficulty = 'easy' | 'medium' | 'hard';

// ============================================================================
// BUILT-IN CURATED MULTI-LANGUAGE & CATEGORY DICTIONARY
// ============================================================================

export const WORD_DICTIONARY: string[] = [
  // 3-4 letter words
  'ACE', 'ACT', 'AGE', 'AID', 'AIM', 'AIR', 'ANT', 'APE', 'ARC', 'ARK', 'ARM', 'ART', 'ASH', 'ASK', 'AXE',
  'BAG', 'BAT', 'BAY', 'BED', 'BEE', 'BET', 'BID', 'BIN', 'BIT', 'BOW', 'BOX', 'BOY', 'BUD', 'BUG', 'BUS',
  'CAB', 'CAM', 'CAN', 'CAP', 'CAR', 'CAT', 'COB', 'COD', 'COG', 'COT', 'COW', 'CRY', 'CUB', 'CUP', 'CUT',
  'DAB', 'DAD', 'DAM', 'DAY', 'DEN', 'DEW', 'DIG', 'DIM', 'DIP', 'DOG', 'DOT', 'DRY', 'DUB', 'DUG', 'DUO',
  'EAR', 'EAT', 'EEL', 'EGG', 'EGO', 'ELF', 'ELK', 'ELM', 'END', 'ERA', 'EVE', 'EWE', 'EYE',
  'FAN', 'FAR', 'FED', 'FEE', 'FEN', 'FIG', 'FIN', 'FIR', 'FIT', 'FIX', 'FLY', 'FOE', 'FOG', 'FOR', 'FOX', 'FRY', 'FUN', 'FUR',
  'GAP', 'GAS', 'GEL', 'GEM', 'GET', 'GIG', 'GIN', 'GOD', 'GOT', 'GUM', 'GUN', 'GUT', 'GUY', 'GYM',
  'HAD', 'HAM', 'HAT', 'HAY', 'HEM', 'HEN', 'HER', 'HEW', 'HEX', 'HID', 'HIM', 'HIP', 'HIS', 'HIT', 'HOG', 'HOP', 'HOT', 'HOW', 'HUB', 'HUE', 'HUG', 'HUM', 'HUT',
  'ICE', 'ICY', 'ILL', 'IMP', 'INK', 'INN', 'ION', 'IRE', 'IRK', 'IVY',
  'JAB', 'JAG', 'JAM', 'JAR', 'JAW', 'JAY', 'JET', 'JIG', 'JOB', 'JOG', 'JOT', 'JOY', 'JUG', 'JUT',
  'KEG', 'KEN', 'KEY', 'KID', 'KIN', 'KIT',
  'LAB', 'LAC', 'LAD', 'LAG', 'LAP', 'LAW', 'LAX', 'LAY', 'LEA', 'LED', 'LEG', 'LET', 'LID', 'LIE', 'LIP', 'LIT', 'LOG', 'LOT', 'LOW', 'LUG', 'LYE',
  'MAD', 'MAN', 'MAP', 'MAR', 'MAT', 'MAW', 'MAX', 'MAY', 'MEN', 'MET', 'MIX', 'MOB', 'MOD', 'MOM', 'MOP', 'MOW', 'MUD', 'MUG', 'MUM',
  'NAB', 'NAG', 'NAP', 'NAY', 'NET', 'NEW', 'NIB', 'NIL', 'NIP', 'NIT', 'NOD', 'NOR', 'NOT', 'NOW', 'NUB', 'NUN', 'NUT',
  'OAK', 'OAR', 'OAT', 'ODD', 'ODE', 'OFF', 'OFT', 'OIL', 'OLD', 'ONE', 'OPT', 'ORB', 'ORE', 'OUR', 'OUT', 'OVA', 'OWE', 'OWL', 'OWN',
  'PAD', 'PAL', 'PAN', 'PAP', 'PAR', 'PAT', 'PAW', 'PAY', 'PEA', 'PEG', 'PEN', 'PEP', 'PER', 'PET', 'PEW', 'PIE', 'PIG', 'PIN', 'PIT', 'PLY', 'POD', 'POP', 'POT', 'POW', 'PRO', 'PRY', 'PUB', 'PUG', 'PUN', 'PUP', 'PUS', 'PUT',
  'QUA', 'QUO',
  'RAD', 'RAG', 'RAM', 'RAN', 'RAP', 'RAT', 'RAW', 'RAY', 'RED', 'REF', 'REP', 'RIB', 'RID', 'RIG', 'RIM', 'RIP', 'ROB', 'ROD', 'ROE', 'ROT', 'ROW', 'RUB', 'RUG', 'RUM', 'RUN', 'RUT', 'RYE',
  'SAC', 'SAD', 'SAG', 'SAP', 'SAT', 'SAW', 'SAY', 'SEA', 'SET', 'SEW', 'SHE', 'SHY', 'SIN', 'SIP', 'SIR', 'SIS', 'SIT', 'SIX', 'SKI', 'SKY', 'SLY', 'SOB', 'SOD', 'SON', 'SOP', 'SOT', 'SOW', 'SOY', 'SPA', 'SPY', 'STY', 'SUB', 'SUE', 'SUM', 'SUN', 'SUP',
  'TAB', 'TAD', 'TAG', 'TAN', 'TAP', 'TAR', 'TAT', 'TAX', 'TEA', 'TED', 'TEE', 'TEN', 'THE', 'THY', 'TIC', 'TIE', 'TIN', 'TIP', 'TOE', 'TON', 'TOO', 'TOP', 'TOR', 'TOT', 'TOW', 'TOY', 'TRY', 'TUB', 'TUG', 'TUN', 'TWO',
  'URN', 'USE',
  'VAN', 'VAT', 'VET', 'VEX', 'VIA', 'VIE', 'VOW',
  'WAD', 'WAG', 'WAN', 'WAR', 'WAS', 'WAX', 'WAY', 'WEB', 'WED', 'WEE', 'WET', 'WHO', 'WHY', 'WIG', 'WIN', 'WIT', 'WOE', 'WOK', 'WON', 'WOO', 'WOW', 'WRY',
  'YAK', 'YAM', 'YAP', 'YAW', 'YEA', 'YES', 'YET', 'YEW', 'YIN', 'YOU', 'YOW',
  'ZAP', 'ZED', 'ZEE', 'ZEN', 'ZIG', 'ZIP', 'ZIT', 'ZOO',

  // 4-8 letter common English & anagram-rich sets
  'ABLE', 'ACRE', 'ARCH', 'AREA', 'ARMY', 'ARTS', 'ATOM', 'AUNT', 'AUTO',
  'BACK', 'BAKE', 'BALM', 'BAND', 'BANE', 'BANK', 'BARE', 'BARK', 'BARN', 'BASE', 'BATH', 'BEAD', 'BEAK', 'BEAM', 'BEAN', 'BEAR', 'BEAT', 'BECK', 'BEEF', 'BEEN', 'BEER', 'BELL', 'BELT', 'BEND', 'BENT', 'BEST', 'BIKE', 'BILL', 'BIND', 'BIRD', 'BITE', 'BLOW', 'BLUE', 'BOAT', 'BODY', 'BOIL', 'BOLD', 'BOLT', 'BOND', 'BONE', 'BOOK', 'BOOM', 'BOOT', 'BORE', 'BORN', 'BOSS', 'BOTH', 'BOWL', 'BRAG', 'BRAN', 'BRAY', 'BREW', 'BRIM', 'BROW', 'BULB', 'BULK', 'BULL', 'BUMP', 'BURN', 'BURP', 'BUSH', 'BUSY', 'BYTE',
  'CAFE', 'CAGE', 'CAKE', 'CALF', 'CALL', 'CALM', 'CAME', 'CAMP', 'CANE', 'CAPE', 'CARD', 'CARE', 'CARP', 'CART', 'CASE', 'CASH', 'CAST', 'CAVE', 'CELL', 'CHAT', 'CHEF', 'CHEW', 'CHIN', 'CHIP', 'CHOP', 'CHOW', 'CITE', 'CITY', 'CLAD', 'CLAM', 'CLAN', 'CLAP', 'CLAW', 'CLAY', 'CLIP', 'CLOG', 'CLUB', 'CLUE', 'COAL', 'COAT', 'CODE', 'COIL', 'COIN', 'COLD', 'COLE', 'COLT', 'COMB', 'COME', 'CONE', 'COOK', 'COOL', 'COPE', 'COPY', 'CORD', 'CORE', 'CORK', 'CORN', 'COST', 'COSY', 'COVE', 'CRAB', 'CRAG', 'CRAM', 'CREW', 'CRIB', 'CROP', 'CROW', 'CRUX', 'CUBE', 'CUFF', 'CULT', 'CURB', 'CURD', 'CURE', 'CURL', 'CUSP', 'CUTE',
  'DAMP', 'DARE', 'DARK', 'DARN', 'DART', 'DASH', 'DATA', 'DATE', 'DAWN', 'DAYS', 'DEAD', 'DEAF', 'DEAL', 'DEAN', 'DEAR', 'DEBT', 'DECK', 'DEED', 'DEEM', 'DEEP', 'DEER', 'DELI', 'DEMO', 'DENT', 'DENY', 'DESK', 'DIAL', 'DICE', 'DIET', 'DIME', 'DINE', 'DIRE', 'DIRT', 'DISC', 'DISH', 'DISK', 'DIVE', 'DOCK', 'DOES', 'DOLE', 'DOLL', 'DOME', 'DONE', 'DOOM', 'DOOR', 'DOSE', 'DOTE', 'DOUR', 'DOVE', 'DOWN', 'DRAB', 'DRAG', 'DRAM', 'DRAW', 'DREW', 'DRIP', 'DROP', 'DRUM', 'DUAL', 'DUCK', 'DUCT', 'DUEL', 'DUET', 'DUKE', 'DULL', 'DUMB', 'DUMP', 'DUNE', 'DUSK', 'DUST', 'DUTY',
  'EACH', 'EARL', 'EARN', 'EASE', 'EAST', 'EASY', 'EATS', 'ECHO', 'EDGE', 'EDIT', 'ELSE', 'EMIT', 'ENDS', 'ENVY', 'EPIC', 'EURO', 'EVEN', 'EVER', 'EVIL', 'EXAM', 'EXIT', 'EYES',
  'FACE', 'FACT', 'FADE', 'FAIL', 'FAIR', 'FAKE', 'FALL', 'FAME', 'FANG', 'FARE', 'FARM', 'FAST', 'FATE', 'FAWN', 'FEAR', 'FEAT', 'FEED', 'FEEL', 'FEET', 'FELL', 'FELT', 'FEND', 'FERN', 'FEST', 'FEUD', 'FILE', 'FILL', 'FILM', 'FIND', 'FINE', 'FIRE', 'FIRM', 'FISH', 'FIST', 'FIVE', 'FLAG', 'FLAP', 'FLAT', 'FLAW', 'FLAX', 'FLEA', 'FLED', 'FLEE', 'FLEW', 'FLEX', 'FLIP', 'FLIT', 'FLOE', 'FLOG', 'FLOW', 'FLUB', 'FLUX', 'FOAM', 'FOIL', 'FOLD', 'FOLK', 'FOND', 'FONT', 'FOOD', 'FOOL', 'FOOT', 'FORD', 'FORE', 'FORK', 'FORM', 'FORT', 'FOUL', 'FOUR', 'FOWL', 'FRAY', 'FREE', 'FRET', 'FROG', 'FROM', 'FUEL', 'FULL', 'FUME', 'FUND', 'FUNK', 'FURY', 'FUSE', 'FUSS',
  'GAIN', 'GAIT', 'GALA', 'GALE', 'GAME', 'GANG', 'GAPE', 'GARB', 'GASH', 'GASP', 'GATE', 'GAVE', 'GAZE', 'GEAR', 'GEEK', 'GELD', 'GENE', 'GERM', 'GIFT', 'GILD', 'GILL', 'GILT', 'GIRL', 'GIVE', 'GLAD', 'GLEE', 'GLEN', 'GLIB', 'GLOB', 'GLOM', 'GLOW', 'GLUE', 'GLUT', 'GNAT', 'GNAW', 'GOAD', 'GOAL', 'GOAT', 'GOLD', 'GOLF', 'GONE', 'GOOD', 'GOOF', 'GORE', 'GORY', 'GOSH', 'GOWN', 'GRAB', 'GRAD', 'GRAM', 'GRAY', 'GREW', 'GREY', 'GRID', 'GRIM', 'GRIN', 'GRIP', 'GRIT', 'GROW', 'GRUB', 'GULF', 'GULL', 'GULP', 'GURU', 'GUSH', 'GUST', 'GUTS',
  'HACK', 'HAIL', 'HAIR', 'HALE', 'HALF', 'HALL', 'HALO', 'HALT', 'HAND', 'HANG', 'HARD', 'HARE', 'HARK', 'HARM', 'HARP', 'HASH', 'HAST', 'HATE', 'HAUL', 'HAVE', 'HAWK', 'HAZE', 'HAZY', 'HEAD', 'HEAL', 'HEAP', 'HEAR', 'HEAT', 'HEED', 'HEEL', 'HEFT', 'HEIR', 'HELD', 'HELL', 'HELM', 'HELP', 'HERB', 'HERD', 'HERE', 'HERO', 'HERS', 'HEWN', 'HIDE', 'HIGH', 'HIKE', 'HILL', 'HILT', 'HIND', 'HINT', 'HIRE', 'HISS', 'HIVE', 'HOAX', 'HOCK', 'HOLD', 'HOLE', 'HOLY', 'HOME', 'HONE', 'HONK', 'HOOD', 'HOOF', 'HOOK', 'HOOP', 'HOOT', 'HOPE', 'HORN', 'HOSE', 'HOST', 'HOUR', 'HOWL', 'HUCK', 'HUGE', 'HULA', 'HULK', 'HULL', 'HUMP', 'HUNG', 'HUNK', 'HUNT', 'HURL', 'HURT', 'HUSH', 'HUSK', 'HYMN', 'HYPE',
  'ICON', 'IDEA', 'IDLE', 'IDLY', 'IDOL', 'INCH', 'INFO', 'INTO', 'IRON', 'ISLE', 'ITCH', 'ITEM',
  'JACK', 'JADE', 'JAIL', 'JAMB', 'JANE', 'JAZZ', 'JEAN', 'JEEP', 'JEER', 'JELL', 'JERK', 'JEST', 'JIBE', 'JILT', 'JINX', 'JIVE', 'JOCK', 'JOHN', 'JOIN', 'JOKE', 'JOLT', 'JOSH', 'JOST', 'JOWL', 'JUDO', 'JUMP', 'JUNE', 'JUNK', 'JURY', 'JUST', 'JUTE',
  'KALE', 'KEEL', 'KEEN', 'KEEP', 'KELP', 'KENO', 'KEPT', 'KERN', 'KHAN', 'KICK', 'KIDS', 'KILL', 'KILN', 'KILT', 'KIND', 'KING', 'KINK', 'KISS', 'KITE', 'KNEE', 'KNEW', 'KNIT', 'KNOB', 'KNOT', 'KNOW',
  'LACE', 'LACK', 'LACY', 'LADE', 'LADY', 'LAID', 'LAIN', 'LAIR', 'LAKE', 'LAMA', 'LAMB', 'LAME', 'LAMP', 'LAND', 'LANE', 'LANK', 'LARD', 'LARK', 'LASH', 'LASS', 'LAST', 'LATE', 'LATH', 'LAUD', 'LAVA', 'LAWN', 'LAWS', 'LEAD', 'LEAF', 'LEAK', 'LEAN', 'LEAP', 'LEAR', 'LEAS', 'LEEK', 'LEER', 'LEFT', 'LEGS', 'LEND', 'LENS', 'LENT', 'LESS', 'LEST', 'LEVY', 'LIAR', 'LICE', 'LICK', 'LIDS', 'LIED', 'LIEN', 'LIEU', 'LIFE', 'LIFT', 'LIKE', 'LILT', 'LILY', 'LIMB', 'LIME', 'LIMP', 'LINE', 'LINK', 'LINT', 'LION', 'LIPS', 'LISP', 'LIST', 'LITE', 'LIVE', 'LOAD', 'LOAF', 'LOAM', 'LOAN', 'LOBE', 'LOCH', 'LOCK', 'LODE', 'LOFT', 'LOGO', 'LOIN', 'LONE', 'LONG', 'LOOK', 'LOOM', 'LOON', 'LOOP', 'LOOT', 'LOPE', 'LORD', 'LORE', 'LORN', 'LOSE', 'LOSS', 'LOST', 'LOTH', 'LOTS', 'LOUD', 'LOUT', 'LOVE', 'LUCK', 'LUGE', 'LULL', 'LUMP', 'LUNG', 'LURE', 'LURK', 'LUSH', 'LUST', 'LUTE', 'LUXE', 'LYNX', 'LYRE',
  'MACE', 'MADE', 'MAGI', 'MAID', 'MAIL', 'MAIM', 'MAIN', 'MAKE', 'MALE', 'MALL', 'MALT', 'MAMA', 'MANE', 'MANY', 'MAPS', 'MARE', 'MARK', 'MARL', 'MARS', 'MART', 'MASH', 'MASK', 'MASS', 'MAST', 'MATE', 'MATH', 'MAUL', 'MAZE', 'MEAD', 'MEAL', 'MEAN', 'MEAT', 'MEEK', 'MEET', 'MELD', 'MELT', 'MEMO', 'MEND', 'MENU', 'MERE', 'MESH', 'MESS', 'MICA', 'MICE', 'MILD', 'MILE', 'MILK', 'MILL', 'MIME', 'MIND', 'MINE', 'MINI', 'MINK', 'MINT', 'MIRE', 'MIRK', 'MISS', 'MIST', 'MITE', 'MITT', 'MOAN', 'MOAT', 'MOCK', 'MODE', 'MODS', 'MOLD', 'MOLE', 'MOLT', 'MONK', 'MONO', 'MOOD', 'MOON', 'MOOR', 'MOOT', 'MOPE', 'MORE', 'MORN', 'MOSS', 'MOST', 'MOTH', 'MOVE', 'MOWN', 'MUCH', 'MUCK', 'MUFF', 'MULE', 'MULL', 'MURK', 'MUSE', 'MUSH', 'MUSK', 'MUST', 'MUTE', 'MUTT', 'MYTH',
  'NAIL', 'NAME', 'NAPE', 'NARK', 'NAVE', 'NAVY', 'NEAP', 'NEAR', 'NEAT', 'NECK', 'NEED', 'NEON', 'NERD', 'NEST', 'NETS', 'NEWS', 'NEWT', 'NEXT', 'NICE', 'NICK', 'NIGH', 'NINE', 'NODE', 'NOEL', 'NONE', 'NOOK', 'NOON', 'NORM', 'NOSE', 'NOSY', 'NOTE', 'NOUN', 'NOVA', 'NUDE', 'NUKE', 'NULL', 'NUMB', 'NUNS', 'NUTS',
  'OATH', 'OBEY', 'ODDS', 'ODOR', 'OGRE', 'OILS', 'OILY', 'OKAY', 'OMEN', 'OMIT', 'ONCE', 'ONLY', 'ONTO', 'ONUS', 'ONYX', 'OOZE', 'OPAL', 'OPEN', 'OPUS', 'ORAL', 'ORCA', 'ORES', 'ORGY', 'OUCH', 'OURS', 'OUST', 'OUTS', 'OVAL', 'OVEN', 'OVER', 'OWED', 'OWES', 'OWLS', 'OWNS', 'OXEN',
  'PACE', 'PACK', 'PACT', 'PADS', 'PAGE', 'PAID', 'PAIL', 'PAIN', 'PAIR', 'PALE', 'PALL', 'PALM', 'PANE', 'PANG', 'PANS', 'PANT', 'PAPA', 'PARE', 'PARK', 'PART', 'PASS', 'PAST', 'PATE', 'PATH', 'PATS', 'PAVE', 'PAWL', 'PAWN', 'PAWS', 'PEAK', 'PEAL', 'PEAR', 'PEAS', 'PEAT', 'PECK', 'PEED', 'PEEK', 'PEEL', 'PEEN', 'PEEP', 'PEER', 'PELT', 'PEND', 'PENS', 'PENT', 'PEON', 'PERK', 'PERM', 'PERT', 'PESO', 'PEST', 'PETS', 'PEWS', 'PHEW', 'PICK', 'PIED', 'PIER', 'PIES', 'PIGS', 'PIKE', 'PILE', 'PILL', 'PIMP', 'PINE', 'PING', 'PINK', 'PINS', 'PINT', 'PIPE', 'PISH', 'PISS', 'PITH', 'PITS', 'PITY', 'PLAN', 'PLAT', 'PLAY', 'PLEA', 'PLED', 'PLOD', 'PLOP', 'PLOT', 'PLOW', 'PLOY', 'PLUG', 'PLUM', 'PLUS', 'POCK', 'PODS', 'POEM', 'POET', 'POKE', 'POKY', 'POLE', 'POLL', 'POLO', 'POMP', 'POND', 'PONE', 'PONY', 'POOL', 'POOP', 'POOR', 'POPE', 'POPS', 'PORE', 'PORK', 'PORN', 'PORT', 'POSE', 'POSH', 'POST', 'POSY', 'POTS', 'POUR', 'POUT', 'PRAY', 'PREP', 'PREY', 'PRIG', 'PRIM', 'PROD', 'PROF', 'PROM', 'PROP', 'PROS', 'PROW', 'PRYS', 'PUBS', 'PUCK', 'PUFF', 'PUGS', 'PUKE', 'PULL', 'PULP', 'PUMA', 'PUMP', 'PUNK', 'PUNS', 'PUNT', 'PUNY', 'PUPA', 'PUPS', 'PURE', 'PURL', 'PURR', 'PUSH', 'PUSS', 'PUTS', 'PUTT', 'PYRE',
  'QUAD', 'QUAY', 'QUID', 'QUIP', 'QUIT', 'QUIZ',
  'RACE', 'RACK', 'RACY', 'RAFT', 'RAGE', 'RAGS', 'RAID', 'RAIL', 'RAIN', 'RAKE', 'RAMP', 'RAMS', 'RANG', 'RANK', 'RANT', 'RAPE', 'RAPS', 'RAPT', 'RARE', 'RASH', 'RASP', 'RATE', 'RATS', 'RAVE', 'RAYS', 'RAZE', 'READ', 'REAL', 'REAM', 'REAP', 'REAR', 'REDO', 'REDS', 'REED', 'REEF', 'REEK', 'REEL', 'REIN', 'RELY', 'REMS', 'REND', 'RENT', 'REPS', 'REST', 'RIBS', 'RICE', 'RICH', 'RICK', 'RIDE', 'RIDS', 'RIFE', 'RIFF', 'RIFT', 'RIGS', 'RILE', 'RILL', 'RIME', 'RIMS', 'RIND', 'RING', 'RINK', 'RIOT', 'RIPE', 'RIPS', 'RISE', 'RISK', 'RITE', 'ROAD', 'ROAM', 'ROAN', 'ROAR', 'ROBE', 'ROBS', 'ROCK', 'RODE', 'RODS', 'ROES', 'ROLE', 'ROLL', 'ROMP', 'ROOF', 'ROOK', 'ROOM', 'ROOT', 'ROPE', 'ROSE', 'ROSY', 'ROTE', 'ROTS', 'ROUT', 'ROVE', 'ROWS', 'RUBE', 'RUBS', 'RUBY', 'RUCK', 'RUDE', 'RUED', 'RUES', 'RUFF', 'RUGS', 'RUIN', 'RULE', 'RUMP', 'RUMS', 'RUNE', 'RUNG', 'RUNS', 'RUNT', 'RUSE', 'RUSH', 'RUSK', 'RUST', 'RUTH', 'RUTS',
  'SACK', 'SACS', 'SAFE', 'SAGA', 'SAGE', 'SAGO', 'SAGS', 'SAID', 'SAIL', 'SAKE', 'SALE', 'SALT', 'SAME', 'SAND', 'SANE', 'SANG', 'SANK', 'SANS', 'SAPS', 'SARI', 'SASH', 'SASS', 'SATE', 'SAVE', 'SAWN', 'SAWS', 'SAYS', 'SCAB', 'SCAD', 'SCAM', 'SCAN', 'SCAR', 'SCAT', 'SCOT', 'SCOW', 'SCUD', 'SCUM', 'SEAL', 'SEAM', 'SEAR', 'SEAS', 'SEAT', 'SECT', 'SEED', 'SEEK', 'SEEM', 'SEEN', 'SEEP', 'SEER', 'SEES', 'SELF', 'SELL', 'SEMI', 'SEND', 'SENT', 'SEPT', 'SERF', 'SETS', 'SEWN', 'SEWS', 'SEXY', 'SHAD', 'SHAG', 'SHAH', 'SHAM', 'SHAT', 'SHAW', 'SHAY', 'SHED', 'SHES', 'SHEW', 'SHIM', 'SHIN', 'SHIP', 'SHIT', 'SHIV', 'SHOD', 'SHOE', 'SHOO', 'SHOP', 'SHOT', 'SHOW', 'SHUN', 'SHUT', 'SICK', 'SIDE', 'SIFT', 'SIGH', 'SIGN', 'SILK', 'SILL', 'SILO', 'SILT', 'SINE', 'SING', 'SINK', 'SINS', 'SIPS', 'SIRE', 'SIRS', 'SITE', 'SITS', 'SIZE', 'SKEW', 'SKID', 'SKIM', 'SKIN', 'SKIP', 'SKIS', 'SKIT', 'SLAB', 'SLAG', 'SLAM', 'SLAP', 'SLAT', 'SLAW', 'SLAY', 'SLED', 'SLEW', 'SLID', 'SLIM', 'SLIP', 'SLIT', 'SLOB', 'SLOE', 'SLOG', 'SLOP', 'SLOT', 'SLOW', 'SLUB', 'SLUE', 'SLUG', 'SLUM', 'SLUR', 'SLUT', 'SMOG', 'SMUG', 'SMUT', 'SNAG', 'SNAP', 'SNIP', 'SNIT', 'SNOB', 'SNOT', 'SNOW', 'SNUB', 'SNUG', 'SOAK', 'SOAP', 'SOAR', 'SOBS', 'SOCK', 'SODA', 'SODS', 'SOFA', 'SOFT', 'SOIL', 'SOLD', 'SOLE', 'SOLO', 'SOME', 'SONG', 'SONS', 'SOON', 'SOOT', 'SOPS', 'SORE', 'SORT', 'SOTS', 'SOUL', 'SOUP', 'SOUR', 'SOWN', 'SOWS', 'SOYA', 'SPAN', 'SPAR', 'SPAS', 'SPAT', 'SPAY', 'SPEC', 'SPED', 'SPEW', 'SPIN', 'SPIT', 'SPOT', 'SPRY', 'SPUD', 'SPUN', 'SPUR', 'STAB', 'STAG', 'STAR', 'STAT', 'STAY', 'STEM', 'STEP', 'STEW', 'STIR', 'STOP', 'STOW', 'STUB', 'STUD', 'STUN', 'STYE', 'SUBS', 'SUCH', 'SUCK', 'SUDS', 'SUED', 'SUES', 'SUET', 'SUIT', 'SULK', 'SUMO', 'SUMP', 'SUMS', 'SUNG', 'SUNK', 'SUNS', 'SUPS', 'SURE', 'SURF', 'SWAB', 'SWAG', 'SWAM', 'SWAN', 'SWAP', 'SWAT', 'SWAY', 'SWIG', 'SWIM', 'SWOB', 'SWOP', 'SWUM', 'SYNC',
  'TABS', 'TACK', 'TACO', 'TACT', 'TADS', 'TAGS', 'TAIL', 'TAKE', 'TALC', 'TALE', 'TALK', 'TALL', 'TAME', 'TAMP', 'TAMS', 'TANG', 'TANK', 'TANS', 'TAPE', 'TAPS', 'TARE', 'TARN', 'TARO', 'TARP', 'TARS', 'TART', 'TASK', 'TAUT', 'TAXI', 'TEAK', 'TEAL', 'TEAM', 'TEAR', 'TEAS', 'TEAT', 'TECH', 'TEED', 'TEEM', 'TEEN', 'TEES', 'TELL', 'TEMP', 'TEND', 'TENS', 'TENT', 'TERM', 'TERN', 'TEST', 'TEXT', 'THAN', 'THAT', 'THAW', 'THEE', 'THEM', 'THEN', 'THEY', 'THIN', 'THIS', 'THOU', 'THRU', 'THUD', 'THUG', 'THUS', 'TICK', 'TICS', 'TIDE', 'TIDY', 'TIED', 'TIER', 'TIES', 'TIFF', 'TIKE', 'TILE', 'TILL', 'TILT', 'TIME', 'TINE', 'TING', 'TINS', 'TINT', 'TINY', 'TIPS', 'TIRE', 'TIRO', 'TOAD', 'TOCK', 'TODO', 'TOED', 'TOES', 'TOFF', 'TOFU', 'TOGA', 'TOGS', 'TOIL', 'TOKE', 'TOLD', 'TOLE', 'TOLL', 'TOMB', 'TOME', 'TOMS', 'TONE', 'TONG', 'TONS', 'TONY', 'TOOK', 'TOOL', 'TOOT', 'TOPE', 'TOPS', 'TORE', 'TORN', 'TORO', 'TORS', 'TORT', 'TORY', 'TOSS', 'TOST', 'TOTE', 'TOTS', 'TOUR', 'TOUT', 'TOWN', 'TOWS', 'TOYS', 'TRAM', 'TRAP', 'TRAY', 'TREE', 'TREK', 'TREY', 'TRIG', 'TRIM', 'TRIO', 'TRIP', 'TROD', 'TROT', 'TROW', 'TROY', 'TRUE', 'TSAR', 'TUBA', 'TUBE', 'TUBS', 'TUCK', 'TUFT', 'TUGS', 'TULE', 'TUNA', 'TUNE', 'TUNS', 'TURD', 'TURF', 'TURK', 'TURN', 'TUSH', 'TUSK', 'TUTS', 'TUTU', 'TWAE', 'TWAS', 'TWEE', 'TWIG', 'TWIN', 'TWIT', 'TWOS', 'TYKE', 'TYPE', 'TYPO', 'TYRE', 'TYRO',
  'UGLY', 'UNDO', 'UNIT', 'UNTO', 'UPON', 'URGE', 'URNS', 'USED', 'USER', 'USES',
  'VAIN', 'VALE', 'VAMP', 'VANE', 'VANS', 'VARY', 'VASE', 'VAST', 'VATS', 'VEAL', 'VEER', 'VEIL', 'VEIN', 'VELD', 'VEND', 'VENT', 'VERB', 'VERT', 'VERY', 'VEST', 'VETO', 'VETS', 'VIAL', 'VIBE', 'VICE', 'VIDE', 'VIED', 'VIES', 'VIEW', 'VILE', 'VINE', 'VINO', 'VIOL', 'VISA', 'VISE', 'VITA', 'VIVA', 'VOID', 'VOLE', 'VOLT', 'VOTE', 'VOWS', 'VROW',
  'WADE', 'WADI', 'WADS', 'WAFT', 'WAGE', 'WAGS', 'WAIF', 'WAIL', 'WAIN', 'WAIT', 'WAKE', 'WALE', 'WALK', 'WALL', 'WAND', 'WANE', 'WANK', 'WANT', 'WARD', 'WARE', 'WARK', 'WARM', 'WARN', 'WARP', 'WARS', 'WART', 'WARY', 'WASH', 'WASP', 'WAST', 'WATT', 'WAUL', 'WAVE', 'WAVY', 'WAWA', 'WAXY', 'WAYS', 'WEAK', 'WEAL', 'WEAN', 'WEAR', 'WEBS', 'WEDS', 'WEED', 'WEEK', 'WEEN', 'WEEP', 'WEER', 'WEES', 'WEET', 'WEFT', 'WEIR', 'WEKA', 'WELD', 'WELL', 'WELT', 'WEND', 'WENS', 'WENT', 'WEPT', 'WERE', 'WERT', 'WEST', 'WETS', 'WHAM', 'WHAP', 'WHAT', 'WHEE', 'WHEN', 'WHET', 'WHEW', 'WHEY', 'WHIG', 'WHIM', 'WHIN', 'WHIP', 'WHIR', 'WHIT', 'WHIZ', 'WHOA', 'WHOM', 'WHOP', 'WHUP', 'WHYS', 'WICK', 'WIDE', 'WIFE', 'WIGS', 'WILD', 'WILE', 'WILL', 'WILT', 'WILY', 'WIMP', 'WIND', 'WINE', 'WING', 'WINK', 'WINO', 'WINS', 'WINY', 'WIPE', 'WIRE', 'WIRY', 'WISE', 'WISH', 'WISP', 'WISS', 'WIST', 'WITE', 'WITH', 'WITS', 'WIVE', 'WOAD', 'WOES', 'WOKE', 'WOKS', 'WOLD', 'WOLF', 'WOMB', 'WONK', 'WONS', 'WONT', 'WOOD', 'WOOF', 'WOOL', 'WOOS', 'WORD', 'WORE', 'WORK', 'WORM', 'WORN', 'WORT', 'WOST', 'WOTS', 'WOVE', 'WOWS', 'WRAN', 'WRAP', 'WREN', 'WRIT', 'WUSS',
  'XRAY', 'YACK', 'YAKS', 'YAMS', 'YANG', 'YANK', 'YAPS', 'YARD', 'YARE', 'YARN', 'YAWL', 'YAWN', 'YAWP', 'YAWS', 'YAYS', 'YEAH', 'YEAN', 'YEAR', 'YEAS', 'YECH', 'YELD', 'YELK', 'YELL', 'YELP', 'YENS', 'YERK', 'YESK', 'YEST', 'YETI', 'YETT', 'YEUK', 'YEWS', 'YIDS', 'YILL', 'YINS', 'YIPE', 'YIPS', 'YIRD', 'YIRK', 'YIRR', 'YITE', 'YLEM', 'YOBS', 'YOCK', 'YODE', 'YODH', 'YODS', 'YOGA', 'YOGH', 'YOGI', 'YOKE', 'YOKS', 'YOLK', 'YOND', 'YONI', 'YONT', 'YOOF', 'YOOP', 'YORE', 'YORK', 'YOUK', 'YOUR', 'YOUS', 'YOWE', 'YOWL', 'YOWS', 'YUAN', 'YUCA', 'YUCH', 'YUCK', 'YUFT', 'YUGA', 'YUGS', 'YUKE', 'YUKO', 'YULE', 'YUPS', 'YURT', 'YUTZ', 'YUZU', 'YWIS',
  'ZACK', 'ZAGS', 'ZANY', 'ZAPS', 'ZARF', 'ZEAL', 'ZEBU', 'ZEDS', 'ZEES', 'ZEIN', 'ZEKS', 'ZELS', 'ZEPS', 'ZERK', 'ZERO', 'ZEST', 'ZETA', 'ZIGS', 'ZILL', 'ZINC', 'ZINE', 'ZING', 'ZINS', 'ZIPS', 'ZITI', 'ZITS', 'ZIZZ', 'ZOBO', 'ZOBU', 'ZOEA', 'ZOIC', 'ZOLS', 'ZONA', 'ZONE', 'ZONK', 'ZOOM', 'ZOON', 'ZOOS', 'ZORI', 'ZOUK', 'ZYME',

  // 5-9 letter classic anagram & puzzle words
  'ANGEL', 'ANGLE', 'GLEAN', 'HEART', 'EARTH', 'LISTEN', 'SILENT', 'ENLIST', 'INLETS', 'TINSEL',
  'MASTER', 'STREAM', 'TAMERS', 'PARTS', 'STRAP', 'TRAPS', 'TARPS', 'SPART', 'CARES', 'RACES', 'SCARE', 'ACRES',
  'STONE', 'TONES', 'NOTES', 'ONSET', 'STARE', 'RATES', 'TEARS', 'ASTER', 'ALERT', 'ALTER', 'LATER', 'ARTLE',
  'TRAIN', 'GARDEN', 'DANGER', 'RANGED', 'GANDER', 'POST', 'STOP', 'POTS', 'SPOT', 'TOPS', 'OPTS',
  'SPARE', 'PEARS', 'PARSE', 'REAPS', 'RAPES', 'SPEAR', 'PARES',
  'CRATE', 'TRACE', 'CATER', 'REACT', 'CARTE', 'PLATE', 'LEAPT', 'PETAL', 'PLEAT', 'TEPAL',
  'REINS', 'RESIN', 'RINSE', 'RISEN', 'SIREN', 'PANEL', 'PLANE', 'PENAL', 'NEPAL',
  'BRUSH', 'SHRUB', 'CHART', 'MARCH', 'CHARM', 'STEAM', 'TEAMS', 'MEATS', 'MATES', 'TAMES',
  'QUIET', 'QUITE', 'BREAD', 'BEARD', 'BARED', 'LIGHT', 'NIGHT', 'THING', 'SIGHT', 'FIGHT',
  'OCEAN', 'CANOE', 'SPACE', 'CAPES', 'PACES', 'SMILE', 'MILES', 'LIMES', 'SLIME',
  'ORBIT', 'PLANET', 'GALAXY', 'ROCKET', 'NEBULA', 'SATURN', 'COMET', 'GRAVITY', 'ECLIPSE',
  'PUZZLE', 'CRYPTO', 'CIPHER', 'SECRET', 'DECODE', 'ENIGMA', 'RIDDLE', 'SEARCH', 'CROSSWORD',
  'TEACHER', 'CHEATER', 'HECTARE', 'RETEACH', 'PLAYERS', 'PARSLEY', 'REPLAYS', 'SPARELY',
  'TRIANGLE', 'INTEGRAL', 'RELATING', 'ALERTING', 'ALTERING', 'RESCUED', 'REDUCES', 'SECURED',
  'ALGORITHM', 'LOGARITHM', 'KITCHEN', 'THICKEN', 'DISCOUNT', 'CONDUITS', 'RESERVED', 'REVERSED',
  'PRESENT', 'SERPENT', 'REPENTS', 'SECTION', 'NOTICES', 'GALLERY', 'ALLERGY', 'LARGELY', 'REGALLY',
  'CONVERSATION', 'CONSERVATION', 'ASTRONOMER', 'MOONSTARER', 'DORMITORY', 'DIRTYROOM',
  'SCHOOLMASTER', 'THECLASSROOM', 'DICTIONARY', 'INDICATORY', 'CREATION', 'REACTION',
];

const SIGNATURE_MAP = new Map<string, string[]>();
for (const raw of WORD_DICTIONARY) {
  const sig = raw.split('').sort().join('');
  const list = SIGNATURE_MAP.get(sig) || [];
  if (!list.includes(raw)) list.push(raw);
  SIGNATURE_MAP.set(sig, list);
}

export interface AnagramResult {
  input: string;
  normalized: string;
  exactAnagrams: string[];
  permutations: string[];
  multiWordSplits: string[];
}

function letterFrequency(word: string): Map<string, number> {
  const map = new Map<string, number>();
  for (const ch of splitUnicodeGraphemes(word)) {
    map.set(ch, (map.get(ch) || 0) + 1);
  }
  return map;
}

function canSubtractFreq(total: Map<string, number>, sub: Map<string, number>): Map<string, number> | null {
  const next = new Map(total);
  for (const [k, cnt] of sub.entries()) {
    const cur = next.get(k) || 0;
    if (cur < cnt) return null;
    if (cur === cnt) next.delete(k);
    else next.set(k, cur - cnt);
  }
  return next;
}

/**
 * Generate anagrams from single or multiple words with Unicode awareness and dictionary lookup.
 */
export function generateAnagrams(
  inputRaw: string,
  options?: {
    difficulty?: WordDifficulty;
    customDictionary?: string[];
    maxPermutations?: number;
  }
): AnagramResult {
  const difficulty = options?.difficulty ?? 'medium';
  const maxPerm = options?.maxPermutations ?? 60;
  const cleanedChars = Array.from(inputRaw.normalize('NFC'))
    .filter((ch) => /\p{L}/u.test(ch))
    .map((ch) => ch.toLocaleUpperCase('vi-VN'));
  const normalized = cleanedChars.join('');
  const targetSig = [...cleanedChars].sort((a, b) => a.localeCompare(b)).join('');

  // Build effective dictionary (built-in + optional custom lines)
  const effectiveDict = new Map<string, string[]>(SIGNATURE_MAP);
  if (options?.customDictionary?.length) {
    for (const w of options.customDictionary) {
      const norm = Array.from(w.normalize('NFC'))
        .filter((c) => /\p{L}/u.test(c))
        .map((c) => c.toLocaleUpperCase('vi-VN'))
        .join('');
      if (norm.length >= 2) {
        const sig = Array.from(norm).sort((a, b) => a.localeCompare(b)).join('');
        const arr = effectiveDict.get(sig) || [];
        if (!arr.includes(norm)) arr.push(norm);
        effectiveDict.set(sig, arr);
      }
    }
  }

  const exactAnagrams = (effectiveDict.get(targetSig) || []).filter((w) => w !== normalized);

  // Two-word dictionary phrase splits for longer / multi-word inputs
  const multiWordSplits: string[] = [];
  if (cleanedChars.length >= 5) {
    const targetFreq = letterFrequency(normalized);
    const seenPairs = new Set<string>();
    const allWords = new Set([...WORD_DICTIONARY, ...(options?.customDictionary || [])]);

    for (const cand of allWords) {
      const normCand = Array.from(cand.normalize('NFC'))
        .filter((c) => /\p{L}/u.test(c))
        .map((c) => c.toLocaleUpperCase('vi-VN'))
        .join('');
      const candLen = Array.from(normCand).length;
      if (candLen < 3 || candLen > cleanedChars.length - 3) continue;
      if (difficulty === 'easy' && candLen < 3) continue;
      const rem = canSubtractFreq(targetFreq, letterFrequency(normCand));
      if (!rem) continue;
      const remSig = Array.from(rem.entries())
        .flatMap(([c, count]) => Array<string>(count).fill(c))
        .sort((a, b) => a.localeCompare(b))
        .join('');
      const matches = effectiveDict.get(remSig);
      if (matches) {
        for (const m of matches) {
          const pairKey = [normCand, m].sort().join(' + ');
          if (!seenPairs.has(pairKey)) {
            seenPairs.add(pairKey);
            multiWordSplits.push(`${normCand} ${m}`);
            if (multiWordSplits.length >= 40) break;
          }
        }
      }
      if (multiWordSplits.length >= 40) break;
    }
  }

  // Unique bounded permutations (safe for short words or custom shuffled variants)
  const permutations: string[] = [];
  const seenPerm = new Set<string>([normalized]);
  if (cleanedChars.length >= 2 && cleanedChars.length <= 7) {
    const chars = [...cleanedChars].sort((a, b) => a.localeCompare(b));
    const used = Array(chars.length).fill(false);
    const current: string[] = [];
    const backtrack = () => {
      if (permutations.length >= maxPerm) return;
      if (current.length === chars.length) {
        const str = current.join('');
        if (!seenPerm.has(str)) {
          seenPerm.add(str);
          permutations.push(str);
        }
        return;
      }
      for (let i = 0; i < chars.length; i++) {
        if (used[i]) continue;
        if (i > 0 && chars[i] === chars[i - 1] && !used[i - 1]) continue;
        used[i] = true;
        current.push(chars[i]);
        backtrack();
        current.pop();
        used[i] = false;
      }
    };
    backtrack();
  } else if (cleanedChars.length > 7) {
    for (let attempt = 0; attempt < maxPerm; attempt++) {
      const arr = [...cleanedChars];
      for (let i = arr.length - 1; i > 0; i--) {
        const j = cryptoRandomInt(i + 1);
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      const str = arr.join('');
      if (!seenPerm.has(str)) {
        seenPerm.add(str);
        permutations.push(str);
      }
    }
  }

  const filteredExact =
    difficulty === 'easy'
      ? exactAnagrams
      : difficulty === 'medium'
      ? exactAnagrams
      : exactAnagrams.filter((w) => Array.from(w).length >= 4);

  return {
    input: inputRaw,
    normalized,
    exactAnagrams: filteredExact,
    permutations,
    multiWordSplits,
  };
}

export function validateDictionaryWord(word: string, customDictionary: string[] = []): boolean {
  const norm = Array.from(word.normalize('NFC'))
    .filter((c) => /\p{L}/u.test(c))
    .map((c) => c.toLocaleUpperCase('vi-VN'))
    .join('');
  if (!norm) return false;
  if (WORD_DICTIONARY.includes(norm)) return true;
  return customDictionary.some(
    (w) =>
      Array.from(w.normalize('NFC'))
        .filter((c) => /\p{L}/u.test(c))
        .map((c) => c.toLocaleUpperCase('vi-VN'))
        .join('') === norm
  );
}

// ============================================================================
// WORD SCRAMBLE GENERATOR (Unicode / Vietnamese safe + Phrase + Hint support)
// ============================================================================

export interface ScrambledWordEntry {
  index: number;
  original: string;
  scrambled: string;
  clue?: string;
  revealedPositions: number[];
  hintPattern: string;
}

function scrambleWordToken(token: string, difficulty: WordDifficulty): string {
  const letters = splitUnicodeGraphemes(token);
  if (letters.length <= 1) return token;
  if (letters.length === 2) return letters[1] + letters[0];

  for (let attempt = 0; attempt < 24; attempt++) {
    const arr = [...letters];
    // On Easy, keep first letter fixed if >= 5 letters to make it friendlier
    const startIdx = difficulty === 'easy' && letters.length >= 5 ? 1 : 0;
    for (let i = arr.length - 1; i > startIdx; i--) {
      const j = startIdx + cryptoRandomInt(i - startIdx + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    const candidate = arr.join('');
    if (candidate !== token) return candidate;
  }
  return [...letters].reverse().join('');
}

export function scramblePhrase(phrase: string, difficulty: WordDifficulty): string {
  const words = phrase.normalize('NFC').trim().split(/\s+/);
  return words.map((w) => scrambleWordToken(w.toLocaleUpperCase('vi-VN'), difficulty)).join('   ');
}

export function generateWordScrambleSet(
  rawLines: string[],
  difficulty: WordDifficulty
): ScrambledWordEntry[] {
  const entries: ScrambledWordEntry[] = [];
  let idx = 1;
  for (const rawLine of rawLines) {
    const cleanLine = rawLine.normalize('NFC').trim();
    if (!cleanLine) continue;
    const [wordPart, cluePart] = cleanLine.includes(':')
      ? cleanLine.split(':').map((s) => s.trim())
      : [cleanLine, undefined];
    const upper = wordPart.toLocaleUpperCase('vi-VN');
    const graphemes = splitUnicodeGraphemes(upper);
    const letterCount = graphemes.filter((c) => /\p{L}/u.test(c)).length;
    if (letterCount < 2) continue;

    const scrambled = scramblePhrase(upper, difficulty);
    const revealedPositions: number[] = [];
    if (difficulty === 'easy') {
      revealedPositions.push(0);
      if (graphemes.length >= 6) revealedPositions.push(graphemes.length - 1);
    } else if (difficulty === 'medium') {
      revealedPositions.push(0);
    }

    const hintPattern = graphemes
      .map((ch, i) => {
        if (!/\p{L}/u.test(ch)) return ch;
        return revealedPositions.includes(i) ? ch : '_';
      })
      .join(' ');

    entries.push({
      index: idx++,
      original: upper,
      scrambled,
      clue: cluePart,
      revealedPositions,
      hintPattern,
    });
  }
  return entries;
}

// ============================================================================
// CRYPTOGRAM SUBSTITUTION CIPHER GENERATOR
// ============================================================================

export interface GeneratedCryptogram {
  plaintext: string;
  ciphertext: string;
  cipherMap: Record<string, string>; // plainChar -> cipherChar
  reverseMap: Record<string, string>; // cipherChar -> plainChar
  revealedLetters: string[]; // pre-revealed plaintext letters
  cipherAlphabet: string[];
}

export function generateCryptogram(
  rawText: string,
  difficulty: WordDifficulty = 'medium'
): GeneratedCryptogram {
  const plaintext = rawText.normalize('NFC').trim().toLocaleUpperCase('vi-VN') || 'KNOWLEDGE IS POWER';
  const uniqueLetters = Array.from(
    new Set(Array.from(plaintext).filter((ch) => /\p{L}/u.test(ch)))
  );

  // Build derangement over Latin A-Z + any extra Unicode letters present in plaintext
  const baseAlphabet = Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  const poolSet = new Set(baseAlphabet);
  for (const ch of uniqueLetters) poolSet.add(ch);
  const cipherAlphabet = Array.from(poolSet);

  let shuffled = [...cipherAlphabet];
  for (let attempt = 0; attempt < 40; attempt++) {
    shuffled = [...cipherAlphabet];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = cryptoRandomInt(i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    // Check derangement for active unique letters (never maps a letter to itself)
    let fixedPoint = false;
    for (let i = 0; i < cipherAlphabet.length; i++) {
      if (uniqueLetters.includes(cipherAlphabet[i]) && shuffled[i] === cipherAlphabet[i]) {
        fixedPoint = true;
        break;
      }
    }
    if (!fixedPoint) break;
  }

  // Guarantee zero fixed points deterministically if random trials had any
  for (let i = 0; i < cipherAlphabet.length; i++) {
    if (shuffled[i] === cipherAlphabet[i]) {
      const swapIdx = (i + 1) % cipherAlphabet.length;
      [shuffled[i], shuffled[swapIdx]] = [shuffled[swapIdx], shuffled[i]];
    }
  }

  const cipherMap: Record<string, string> = {};
  const reverseMap: Record<string, string> = {};
  cipherAlphabet.forEach((plainCh, i) => {
    cipherMap[plainCh] = shuffled[i];
    reverseMap[shuffled[i]] = plainCh;
  });

  const ciphertext = Array.from(plaintext)
    .map((ch) => (cipherMap[ch] ? cipherMap[ch] : ch))
    .join('');

  const revealCount =
    difficulty === 'easy'
      ? Math.min(3, Math.max(1, Math.floor(uniqueLetters.length / 4)))
      : difficulty === 'medium'
      ? Math.min(2, uniqueLetters.length >= 4 ? 1 : 0)
      : 0;

  const lettersCopy = [...uniqueLetters];
  const revealedLetters: string[] = [];
  for (let i = 0; i < revealCount && lettersCopy.length > 0; i++) {
    const pickIdx = cryptoRandomInt(lettersCopy.length);
    revealedLetters.push(lettersCopy.splice(pickIdx, 1)[0]);
  }

  return {
    plaintext,
    ciphertext,
    cipherMap,
    reverseMap,
    revealedLetters,
    cipherAlphabet: uniqueLetters,
  };
}

// ============================================================================
// HANGMAN WORD BANK
// ============================================================================

export interface HangmanEntry {
  word: string;
  category: 'Animals' | 'Countries' | 'Science' | 'Technology' | 'Food' | 'Space' | 'Vietnamese';
  difficulty: WordDifficulty;
  hint: string;
}

export const HANGMAN_WORD_BANK: HangmanEntry[] = [
  { word: 'ELEPHANT', category: 'Animals', difficulty: 'easy', hint: 'Largest land mammal with a long trunk' },
  { word: 'PENGUIN', category: 'Animals', difficulty: 'easy', hint: 'Flightless tuxedoed seabird of the Southern Hemisphere' },
  { word: 'CHAMELEON', category: 'Animals', difficulty: 'medium', hint: 'Lizard famous for shifting skin colors' },
  { word: 'PLATYPUS', category: 'Animals', difficulty: 'hard', hint: 'Egg-laying mammal with a duck-like bill' },
  { word: 'DOLPHIN', category: 'Animals', difficulty: 'easy', hint: 'Intelligent marine mammal using echolocation' },
  { word: 'VIETNAM', category: 'Countries', difficulty: 'easy', hint: 'Southeast Asian nation famous for Ha Long Bay and pho' },
  { word: 'JAPAN', category: 'Countries', difficulty: 'easy', hint: 'Island nation known as the Land of the Rising Sun' },
  { word: 'SWITZERLAND', category: 'Countries', difficulty: 'medium', hint: 'Alpine European country known for watches and chocolate' },
  { word: 'MADAGASCAR', category: 'Countries', difficulty: 'hard', hint: 'Large island nation off southeastern Africa famous for lemurs' },
  { word: 'PORTUGAL', category: 'Countries', difficulty: 'medium', hint: 'Iberian nation on the Atlantic coast' },
  { word: 'GRAVITY', category: 'Science', difficulty: 'easy', hint: 'Attractive force between masses' },
  { word: 'MOLECULE', category: 'Science', difficulty: 'medium', hint: 'Two or more atoms chemically bonded together' },
  { word: 'PHOTOSYNTHESIS', category: 'Science', difficulty: 'hard', hint: 'Process plants use to convert light into chemical energy' },
  { word: 'MAGNETISM', category: 'Science', difficulty: 'medium', hint: 'Physical phenomenon produced by moving electric charge' },
  { word: 'ALGORITHM', category: 'Technology', difficulty: 'medium', hint: 'Finite sequence of well-defined problem-solving steps' },
  { word: 'DATABASE', category: 'Technology', difficulty: 'easy', hint: 'Organized collection of structured information' },
  { word: 'ENCRYPTION', category: 'Technology', difficulty: 'hard', hint: 'Scrambling plaintext data into unreadable ciphertext' },
  { word: 'KEYBOARD', category: 'Technology', difficulty: 'easy', hint: 'Primary typing input hardware' },
  { word: 'CROISSANT', category: 'Food', difficulty: 'medium', hint: 'Crescent-shaped flaky French pastry' },
  { word: 'AVOCADO', category: 'Food', difficulty: 'easy', hint: 'Green creamy fruit used to make guacamole' },
  { word: 'CINNAMON', category: 'Food', difficulty: 'medium', hint: 'Warm aromatic spice harvested from tree bark' },
  { word: 'NEBULA', category: 'Space', difficulty: 'medium', hint: 'Giant interstellar cloud of dust and ionized gas' },
  { word: 'SUPERNOVA', category: 'Space', difficulty: 'hard', hint: 'Colossal explosion marking a massive star finale' },
  { word: 'COMET', category: 'Space', difficulty: 'easy', hint: 'Icy solar system body that grows a glowing tail' },
  { word: 'HANOI', category: 'Vietnamese', difficulty: 'easy', hint: 'Capital city of Vietnam beside the Red River' },
  { word: 'BANH MI', category: 'Vietnamese', difficulty: 'easy', hint: 'Crisp Vietnamese baguette sandwich with savory fillings' },
  { word: 'PHỞ BÒ', category: 'Vietnamese', difficulty: 'medium', hint: 'Classic Vietnamese beef noodle soup' },
  { word: 'ÁO DÀI', category: 'Vietnamese', difficulty: 'medium', hint: 'Traditional Vietnamese tailored silk tunic' },
];
