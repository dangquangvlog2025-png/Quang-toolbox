import {
  KeyRound,
  Fingerprint,
  ShieldCheck,
  Hash,
  ShieldAlert,
  FileLock2,
  FileKey2,
  Package,
  Braces,
  CaseSensitive,
  FileCode2,
  AlignLeft,
  TextCursorInput,
  TrendingUp,
  SpellCheck,
  CandlestickChart,
  Shuffle,
  Bitcoin,
  Globe2,
  Clock,
  CalendarDays,
  Cake,
  Gift,
  Grid2X2,
  Flower2,
  BookOpen,
  Spline,
  Lightbulb,
  Coins,
  Dices,
  LayoutGrid,
  SearchCode,
  SquareStack,
  Puzzle,
  Files,
  FilePlus2,
  Barcode,
  QrCode,
  Wifi,
  Pipette,
  Palette,
  Ruler,
  Maximize2,
  Scale,
  Beaker,
  Thermometer,
  Timer,
  Compass,
  Gauge,
  Zap,
  HardDrive,
  Scissors,
  Minimize2,
  FilePenLine,
  PenTool,
  ArrowRightLeft,
  Images,
  ScanLine,
  FilePlus,
  FileType2,
  Camera,
  MonitorDown,
  FileImage,
  LayoutPanelTop,
  PartyPopper,
  FormInput,
  FileUser,
  FileOutput,
  FileText,
  Presentation,
  Table2,
  Newspaper,
  ImagePlus,
  ImageDown,
  Layers2,
  Smartphone,
  PenLine,
  GalleryVerticalEnd,
  FileBox,
  Projector,
  Sheet,
  ScrollText,
  SlidersHorizontal,
  Grid3X3,
  FileSpreadsheet,
  Shapes,
  FileArchive,
  BarChart3,
  TextQuote,
  BookText,
  BookMarked,
  Code,
  BookCopy,
  Database,
  Stamp,
  LayoutTemplate,
  Mail,
} from 'lucide-react';
import type { CategoryId, ToolDefinition, ToolRegistryEntry, ToolSubcategory } from '../types/toolbox';
import { SUITE_TOOLS } from './suiteTools';
import { NETWORK_TOOLS } from './networkTools';
import { SECURITY_TOOLS } from './securityTools';
import { KDP_TOOLS } from './kdpTools';
import { PUZZLE_GAME_TOOLS } from './puzzlesTools';
import { COLOR_TOOLS } from './colorTools';
import { PROGRAMMING_TOOLS } from './programmingTools';
import { TEXT_TOOLS } from './textTools';
import { buildSubcategories, buildToolRegistry, getSubcategoriesForCategory } from './registry';

const RAW_TOOLS: ToolDefinition[] = [
  // A. Security Tools (7)
  {
    id: 1,
    name: 'Password Generator',
    slug: 'password-generator',
    category: 'security-tools',
    description: 'Create strong random passwords with custom length, character sets, and ambiguous-symbol filtering.',
    icon: KeyRound,
    keywords: ['password', 'random', 'strong', 'security', 'keygen', 'passphrase'],
    instructions: [
      'Choose your desired password length using the slider or numeric input.',
      'Select which character classes to include: uppercase, lowercase, numbers, or symbols.',
      'Enable "Exclude ambiguous characters" to omit look-alikes like 0, O, 1, l, and I.',
      'Click Generate and copy the result. Everything runs locally in your browser.',
    ],
    status: 'active',
    loader: () => import('../tools/security/PasswordGenerator'),
  },
  {
    id: 2,
    name: 'GUID Generator',
    slug: 'guid-generator',
    category: 'security-tools',
    description: 'Generate single or bulk RFC 4122 version 4 UUID/GUID strings with one-click copy and TXT export.',
    icon: Fingerprint,
    keywords: ['guid', 'uuid', 'v4', 'identifier', 'random', 'id'],
    instructions: [
      'Set the quantity of GUIDs you want to produce (1 to 100).',
      'Optionally toggle uppercase letters, hyphens, or curly braces.',
      'Click Generate to refresh the batch, then copy all lines or download as a TXT file.',
    ],
    status: 'active',
    loader: () => import('../tools/security/GuidGenerator'),
  },
  {
    id: 3,
    name: 'Password Strength Checker',
    slug: 'password-strength-checker',
    category: 'security-tools',
    description: 'Analyze password entropy, crack resistance, and improvement tips privately in your browser.',
    icon: ShieldCheck,
    keywords: ['password', 'strength', 'checker', 'entropy', 'security', 'meter'],
    instructions: [
      'Type or paste a password into the input field. It never leaves your device.',
      'Review the live strength meter, classification, and estimated entropy in bits.',
      'Apply the listed recommendations to eliminate weak patterns and improve security.',
    ],
    status: 'active',
    loader: () => import('../tools/security/PasswordStrengthChecker'),
  },
  {
    id: 4,
    name: 'MD5 Generator',
    slug: 'md5-generator',
    category: 'security-tools',
    description: 'Compute 128-bit MD5 checksum hashes from any text string immediately on the client.',
    icon: Hash,
    keywords: ['md5', 'hash', 'checksum', 'digest', 'encrypt', 'crypto'],
    instructions: [
      'Enter or paste the text you want to hash into the input box.',
      'The MD5 digest updates instantly in lowercase hexadecimal format.',
      'Toggle uppercase if needed and copy the resulting hash.',
    ],
    status: 'active',
    loader: () => import('../tools/security/Md5Generator'),
  },
  {
    id: 5,
    name: 'SHA-1 Generator',
    slug: 'sha1-generator',
    category: 'security-tools',
    description: 'Compute 160-bit SHA-1 digests via Web Crypto API with modern security deprecation guidance.',
    icon: ShieldAlert,
    keywords: ['sha1', 'sha-1', 'hash', 'digest', 'crypto', 'checksum'],
    instructions: [
      'Enter your text to calculate its SHA-1 digest using the browser Web Crypto API.',
      'Review the security notice: use SHA-256 or newer for passwords and digital signatures.',
      'Copy the hexadecimal digest directly to your clipboard.',
    ],
    status: 'active',
    loader: () => import('../tools/security/Sha1Generator'),
  },
  {
    id: 6,
    name: 'Encode to Base64',
    slug: 'encode-base64',
    category: 'security-tools',
    description: 'Encode plain text, Unicode symbols, and Vietnamese characters into safe Base64 strings.',
    icon: FileLock2,
    keywords: ['base64', 'encode', 'utf8', 'unicode', 'vietnamese', 'converter'],
    instructions: [
      'Type or paste any plain text, including Unicode and Vietnamese diacritics.',
      'Optionally enable URL-safe Base64 output.',
      'Copy the encoded Base64 result with one click.',
    ],
    status: 'active',
    loader: () => import('../tools/security/Base64Encode'),
  },
  {
    id: 7,
    name: 'Decode from Base64',
    slug: 'decode-base64',
    category: 'security-tools',
    description: 'Decode Base64 payloads back into UTF-8 text with clear validation errors on malformed input.',
    icon: FileKey2,
    keywords: ['base64', 'decode', 'utf8', 'unicode', 'vietnamese', 'converter'],
    instructions: [
      'Paste a standard or URL-safe Base64 string into the input box.',
      'Invalid padding or unexpected characters are flagged immediately.',
      'Copy the decoded UTF-8 text output.',
    ],
    status: 'active',
    loader: () => import('../tools/security/Base64Decode'),
  },

  // B. Programming Tools (2)
  {
    id: 8,
    name: 'NPM Package Review',
    slug: 'npm-package-review',
    category: 'programming-tools',
    subcategory: 'Package Tools',
    description: 'Look up live NPM package metadata, latest version, weekly downloads, dependencies, and deprecation status.',
    icon: Package,
    keywords: ['npm', 'package', 'node', 'javascript', 'registry', 'dependencies', 'downloads'],
    instructions: [
      'Enter an NPM package name (for example: react, axios, lodash, or express).',
      'Click Review Package to fetch live metadata from the official NPM Registry API.',
      'Inspect latest version, license, repository links, dependencies, and weekly downloads.',
    ],
    status: 'active',
    loader: () => import('../tools/programming/NpmPackageReview'),
  },
  {
    id: 9,
    name: 'JSON Formatter',
    slug: 'json-formatter',
    category: 'programming-tools',
    subcategory: 'Code & Markup',
    description: 'Beautify, minify, validate, and debug JSON documents with exact error positions and file export.',
    icon: Braces,
    keywords: ['json', 'format', 'beautify', 'minify', 'validate', 'lint', 'parser'],
    instructions: [
      'Paste raw JSON or load a sample payload.',
      'Use Format (2 or 4 spaces) to beautify, Minify to compact, or Validate to verify syntax.',
      'Syntax errors display the exact message and character/line location when reported.',
    ],
    status: 'active',
    loader: () => import('../tools/programming/JsonFormatter'),
  },

  // C. Text Tools (4)
  {
    id: 10,
    name: 'Convert Case',
    slug: 'convert-case',
    category: 'text-tools',
    subcategory: 'Editing & Analysis',
    description: 'Convert text between UPPERCASE, lowercase, Title, Sentence, camelCase, PascalCase, snake_case, kebab-case, and Toggle Case.',
    icon: CaseSensitive,
    keywords: ['case', 'uppercase', 'lowercase', 'camelcase', 'snakecase', 'kebabcase', 'pascalcase', 'title'],
    instructions: [
      'Enter or paste your text in the editor area.',
      'Click any conversion button to transform the text immediately.',
      'Copy the converted output or reset to start fresh.',
    ],
    status: 'active',
    loader: () => import('../tools/text/ConvertCase'),
  },
  {
    id: 11,
    name: 'Html Editor / Viewer',
    slug: 'html-editor-viewer',
    category: 'programming-tools',
    subcategory: 'Code & Markup',
    description: 'Write HTML and inspect a live sandboxed preview side-by-side with safe iframe isolation.',
    icon: FileCode2,
    keywords: ['html', 'editor', 'viewer', 'preview', 'sandbox', 'web', 'code'],
    instructions: [
      'Edit the HTML markup in the code pane to see the preview update live.',
      'Switch between Split, Code Only, and Preview Only layouts as needed.',
      'Preview runs inside a restricted sandbox iframe to block unsafe scripts.',
    ],
    status: 'active',
    loader: () => import('../tools/text/HtmlEditorViewer'),
  },
  {
    id: 12,
    name: 'Lorem Ipsum Generator',
    slug: 'lorem-ipsum-generator',
    category: 'text-tools',
    subcategory: 'Generators',
    description: 'Generate customizable placeholder copy by exact word, sentence, or paragraph count.',
    icon: AlignLeft,
    keywords: ['lorem', 'ipsum', 'placeholder', 'dummy', 'text', 'paragraphs', 'words'],
    instructions: [
      'Select whether to generate words, sentences, or paragraphs.',
      'Enter the desired amount and optionally start with classic "Lorem ipsum dolor sit amet".',
      'Copy the text or download it as a TXT file.',
    ],
    status: 'active',
    loader: () => import('../tools/text/LoremIpsumGenerator'),
  },
  {
    id: 13,
    name: 'Word Counter',
    slug: 'word-counter',
    category: 'text-tools',
    subcategory: 'Editing & Analysis',
    description: 'Count words, characters, characters without spaces, sentences, paragraphs, and estimated reading time.',
    icon: TextCursorInput,
    keywords: ['word', 'counter', 'character', 'sentence', 'paragraph', 'reading time'],
    instructions: [
      'Type or paste any article, essay, or draft into the editor.',
      'All word, character, sentence, and paragraph statistics update in real time.',
      'Reading time is calculated at 200 words per minute.',
    ],
    status: 'active',
    loader: () => import('../tools/text/WordCounter'),
  },

  // D. Finance Tools (5)
  {
    id: 14,
    name: 'Compound Interest Calculator',
    slug: 'compound-interest-calculator',
    category: 'finance-tools',
    subcategory: 'Calculators & Markets',
    description: 'Project investment growth with customizable rate, compounding frequency, regular deposits, and chart breakdown.',
    icon: TrendingUp,
    keywords: ['compound', 'interest', 'calculator', 'investment', 'savings', 'finance', 'growth'],
    instructions: [
      'Enter initial principal, annual interest rate (%), and investment horizon in years.',
      'Select compounding frequency and optional monthly or annual contributions.',
      'Inspect total balance, interest earned, principal contributed, and the growth chart.',
    ],
    status: 'active',
    loader: () => import('../tools/finance/CompoundInterestCalculator'),
  },
  {
    id: 15,
    name: 'Number to Words',
    slug: 'number-to-words',
    category: 'text-tools',
    subcategory: 'Formatting & Conversion',
    description: 'Spell out numbers and decimals in accurate English or Vietnamese words ready for invoices and checks.',
    icon: SpellCheck,
    keywords: ['number', 'words', 'vietnamese', 'english', 'spell', 'invoice', 'check'],
    instructions: [
      'Enter an integer or decimal number (negative values supported).',
      'Switch between English and Vietnamese output modes.',
      'Copy the written form with one click.',
    ],
    status: 'active',
    loader: () => import('../tools/finance/NumberToWords'),
  },
  {
    id: 16,
    name: 'Random Stock Picker',
    slug: 'random-stock-picker',
    category: 'finance-tools',
    subcategory: 'Calculators & Markets',
    description: 'Spin a random draw from your custom stock ticker watchlist with animation and pick history.',
    icon: CandlestickChart,
    keywords: ['stock', 'picker', 'random', 'ticker', 'watchlist', 'equity'],
    instructions: [
      'Enter one ticker symbol per line (or comma-separated).',
      'Click Pick Random Stock to animate the selection.',
      'Results are logged in your local browser history. For entertainment only, not financial advice.',
    ],
    status: 'active',
    loader: () => import('../tools/finance/RandomStockPicker'),
  },
  {
    id: 17,
    name: 'Monkey Stock Picker',
    slug: 'monkey-stock-picker',
    category: 'finance-tools',
    subcategory: 'Calculators & Markets',
    description: 'Simulate Monkey Investing by randomly drafting one or multiple unique stock tickers from your list.',
    icon: Shuffle,
    keywords: ['monkey', 'stock', 'picker', 'random', 'portfolio', 'multiple'],
    instructions: [
      'Paste your candidate stock tickers into the list area.',
      'Choose how many unique tickers to draw at once.',
      'Click Run Monkey Pick. This tool provides random picks only, not investment advice.',
    ],
    status: 'active',
    loader: () => import('../tools/finance/MonkeyStockPicker'),
  },
  {
    id: 18,
    name: 'Random Crypto Picker',
    slug: 'random-crypto-picker',
    category: 'finance-tools',
    subcategory: 'Calculators & Markets',
    description: 'Randomly pick from popular cryptocurrencies or your own custom coin list with local history.',
    icon: Bitcoin,
    keywords: ['crypto', 'bitcoin', 'ethereum', 'random', 'picker', 'coin', 'token'],
    instructions: [
      'Use the built-in list of major cryptocurrencies or add your own symbols.',
      'Click Pick Random Crypto to draw a coin.',
      'Not financial or investment advice — provided for random selection and fun.',
    ],
    status: 'active',
    loader: () => import('../tools/finance/RandomCryptoPicker'),
  },

  // E. Date Tools (5)
  {
    id: 19,
    name: 'World Clock',
    slug: 'world-clock',
    category: 'date-time-tools',
    description: 'Monitor live date and time across multiple international cities and IANA time zones simultaneously.',
    icon: Globe2,
    keywords: ['world', 'clock', 'timezone', 'time', 'city', 'utc', 'live'],
    instructions: [
      'Browse the default live clocks for major global cities.',
      'Select any additional city or time zone from the dropdown and click Add Clock.',
      'Toggle 12-hour or 24-hour display format anytime.',
    ],
    status: 'active',
    loader: () => import('../tools/date/WorldClock'),
  },
  {
    id: 20,
    name: 'Unix Timestamp Now',
    slug: 'unix-timestamp-now',
    category: 'date-time-tools',
    description: 'View live Unix epoch time in seconds and milliseconds and convert timestamps to readable dates.',
    icon: Clock,
    keywords: ['unix', 'timestamp', 'epoch', 'seconds', 'milliseconds', 'converter', 'date'],
    instructions: [
      'Copy the current live epoch in seconds or milliseconds.',
      'Paste any Unix timestamp into the converter to see UTC and local date/time.',
      'Use the reverse converter to turn a date/time input back into a Unix timestamp.',
    ],
    status: 'active',
    loader: () => import('../tools/date/UnixTimestampNow'),
  },
  {
    id: 21,
    name: 'How Many Days to This Date',
    slug: 'how-many-days-to-date',
    category: 'date-time-tools',
    description: 'Calculate exact days, approximate weeks, and months until or since any past or future date.',
    icon: CalendarDays,
    keywords: ['days', 'countdown', 'date', 'difference', 'weeks', 'months', 'past', 'future'],
    instructions: [
      'Pick a target date using the date picker.',
      'View the exact day count along with approximate weeks, months, and years.',
      'Both upcoming dates and past dates are supported automatically.',
    ],
    status: 'active',
    loader: () => import('../tools/date/DaysToDate'),
  },
  {
    id: 22,
    name: 'Age Calculator',
    slug: 'age-calculator',
    category: 'date-time-tools',
    description: 'Calculate precise age in years, months, and days, total days lived, and next birthday countdown.',
    icon: Cake,
    keywords: ['age', 'birthday', 'calculator', 'years', 'months', 'days lived'],
    instructions: [
      'Select your date of birth (and optionally an "as of" date).',
      'Inspect exact age broken down into years, months, and days.',
      'See total days lived and the weekday and countdown to your next birthday.',
    ],
    status: 'active',
    loader: () => import('../tools/date/AgeCalculator'),
  },
  {
    id: 23,
    name: 'How Many Days to Next Christmas',
    slug: 'days-to-next-christmas',
    category: 'date-time-tools',
    description: 'Live countdown to December 25 displaying exact days, hours, minutes, and seconds.',
    icon: Gift,
    keywords: ['christmas', 'countdown', 'days', 'holiday', 'december 25', 'timer'],
    instructions: [
      'The countdown automatically targets the next upcoming December 25.',
      'After December 25 passes, it smoothly rolls forward to the following year.',
      'Share the link or keep the tab open to watch the real-time clock tick down.',
    ],
    status: 'active',
    loader: () => import('../tools/date/DaysToChristmas'),
  },

  // F. Image Tools (1)
  {
    id: 24,
    name: 'Pixelate Image Effect',
    slug: 'pixelate-image-effect',
    category: 'image-tools',
    subcategory: 'Edit & Effects',
    description: 'Upload an image, customize pixel block size, compare before and after, and download PNG or JPG.',
    icon: Grid2X2,
    keywords: ['pixelate', 'image', 'photo', 'mosaic', 'effect', 'png', 'jpg', 'canvas'],
    instructions: [
      'Upload a PNG, JPG, or WebP image (max 15 MB). Processing stays inside your browser.',
      'Adjust pixel size and effect intensity sliders to control the mosaic look.',
      'Use the before/after comparison slider and download the finished PNG or JPG.',
    ],
    status: 'active',
    loader: () => import('../tools/image/PixelateImageEffect'),
  },

  // G. Amazon KDP Tools (3)
  {
    id: 25,
    name: 'Mandala Creator',
    slug: 'mandala-creator',
    category: 'amazon-kdp-tools',
    description: 'Design geometric mandalas with custom petals, rings, motifs, colors, and high-res PNG export for coloring books.',
    icon: Flower2,
    keywords: ['mandala', 'kdp', 'coloring', 'book', 'svg', 'pattern', 'geometric', 'png'],
    instructions: [
      'Pick a geometric style, petal symmetry count, ring layers, and stroke width.',
      'Switch to pure black-on-white Coloring Book mode for Amazon KDP interiors.',
      'Click Random Design for fresh variations and export high-resolution PNG.',
    ],
    status: 'active',
    loader: () => import('../tools/kdp/MandalaCreator'),
  },
  {
    id: 26,
    name: 'Amazon KDP Royalty Calculator',
    slug: 'amazon-kdp-royalty-calculator',
    category: 'amazon-kdp-tools',
    description: 'Estimate Paperback and Hardcover printing costs and royalties using transparent, editable fee schedules.',
    icon: BookOpen,
    keywords: ['amazon', 'kdp', 'royalty', 'calculator', 'paperback', 'hardcover', 'printing cost'],
    instructions: [
      'Select marketplace, book format (Paperback or Hardcover), ink/paper type, trim size, and page count.',
      'Enter your intended list price to see estimated printing cost, minimum price, and net royalty.',
      'Edit the configurable fee schedule values directly to reflect the latest Amazon KDP rate updates.',
    ],
    status: 'active',
    loader: () => import('../tools/kdp/KdpRoyaltyCalculator'),
  },
  {
    id: 27,
    name: 'Picture Dot To Dot',
    slug: 'picture-dot-to-dot',
    category: 'amazon-kdp-tools',
    description: 'Turn uploaded photos into numbered connect-the-dot activity pages with PNG and PDF download for KDP.',
    icon: Spline,
    keywords: ['dot to dot', 'connect the dots', 'kdp', 'activity', 'book', 'pdf', 'png'],
    instructions: [
      'Upload an image with a clear silhouette or high-contrast subject (max 10 MB).',
      'Adjust the point count, edge threshold, and toggle optional connecting guide lines.',
      'Download the clean white-background sheet as PNG or printable PDF.',
    ],
    status: 'active',
    loader: () => import('../tools/kdp/PictureDotToDot'),
  },

  // H. Misc Tools (3)
  {
    id: 28,
    name: 'Random Word and Clue Generator',
    slug: 'random-word-clue-generator',
    category: 'puzzles-games',
    subcategory: 'Random & Games',
    description: 'Generate curated words and clues filtered by topic and difficulty for trivia and guessing games.',
    icon: Lightbulb,
    keywords: ['word', 'clue', 'generator', 'trivia', 'guessing', 'game', 'random'],
    instructions: [
      'Choose a topic category and difficulty level.',
      'Click New Word & Clue to draw a prompt for your game.',
      'Reveal or hide the answer whenever you are ready to share.',
    ],
    status: 'active',
    loader: () => import('../tools/misc/RandomWordClueGenerator'),
  },
  {
    id: 29,
    name: 'Flip Coin',
    slug: 'flip-coin',
    category: 'puzzles-games',
    subcategory: 'Random & Games',
    description: 'Flip a virtual coin with smooth spin animation, heads/tails history, and live outcome statistics.',
    icon: Coins,
    keywords: ['flip', 'coin', 'heads', 'tails', 'random', 'toss', 'decision'],
    instructions: [
      'Click Flip Coin to toss using cryptographically fair randomness.',
      'Track cumulative Heads vs. Tails percentages and recent toss history.',
      'Click Reset Stats to clear the counters.',
    ],
    status: 'active',
    loader: () => import('../tools/misc/FlipCoin'),
  },
  {
    id: 30,
    name: 'Roll Dice',
    slug: 'roll-dice',
    category: 'puzzles-games',
    subcategory: 'Random & Games',
    description: 'Roll multiple D4, D6, D8, D10, D12, or D20 dice with roll animations, individual values, and totals.',
    icon: Dices,
    keywords: ['roll', 'dice', 'd6', 'd20', 'dnd', 'rpg', 'random', 'tabletop'],
    instructions: [
      'Choose your die type (D4 through D20) and the number of dice to roll.',
      'Click Roll Dice to animate the throw and view each die plus the sum.',
      'Previous roll totals remain visible in the recent roll log.',
    ],
    status: 'active',
    loader: () => import('../tools/misc/RollDice'),
  },

  // I. Puzzles (4)
  {
    id: 31,
    name: 'Sudoku Generator',
    slug: 'sudoku-generator',
    category: 'puzzles-games',
    subcategory: 'Puzzles',
    description: 'Generate solvable Sudoku grids across Easy, Medium, Hard, and Expert levels with solutions and PDF export.',
    icon: LayoutGrid,
    keywords: ['sudoku', 'puzzle', 'generator', 'printable', 'pdf', 'kdp', 'brain'],
    instructions: [
      'Select Easy, Medium, Hard, or Expert difficulty and click New Puzzle.',
      'Toggle Show Solution to verify answers right on the grid.',
      'Print directly or download a crisp 2-page PDF (puzzle + answer key).',
    ],
    status: 'active',
    loader: () => import('../tools/puzzles/SudokuGenerator'),
  },
  {
    id: 32,
    name: 'Word Search Generator',
    slug: 'word-search-generator',
    category: 'puzzles-games',
    subcategory: 'Puzzles',
    description: 'Build custom word search grids with adjustable size, difficulty directions, answer keys, PNG, and PDF export.',
    icon: SearchCode,
    keywords: ['word search', 'puzzle', 'grid', 'words', 'pdf', 'png', 'kdp'],
    instructions: [
      'Enter your word list (one word per line, letters A–Z).',
      'Pick grid dimensions and difficulty (controls horizontal, vertical, diagonal, and reverse placement).',
      'Toggle Answer Key to highlight words, then export PNG or printable PDF.',
    ],
    status: 'active',
    loader: () => import('../tools/puzzles/WordSearchGenerator'),
  },
  {
    id: 33,
    name: 'Nonogram Generator',
    slug: 'nonogram-generator',
    category: 'puzzles-games',
    subcategory: 'Puzzles',
    description: 'Create printable Nonogram (Picross) puzzles with automatic row/column clues, solutions, and PDF export.',
    icon: SquareStack,
    keywords: ['nonogram', 'picross', 'griddler', 'puzzle', 'logic', 'pdf'],
    instructions: [
      'Choose a grid size (5×5, 8×8, 10×10, or 12×12) and fill density.',
      'Click Generate to create the clue numbers and matching hidden pattern.',
      'Toggle Show Solution to inspect or export a printable PDF with both puzzle and answer.',
    ],
    status: 'active',
    loader: () => import('../tools/puzzles/NonogramGenerator'),
  },
  {
    id: 34,
    name: 'Word Tile Puzzle',
    slug: 'word-tile-puzzle',
    category: 'puzzles-games',
    subcategory: 'Puzzles',
    description: 'Turn words into scrambled letter-tile sheets with configurable difficulty, PNG, and PDF export.',
    icon: Puzzle,
    keywords: ['word tile', 'scramble', 'anagram', 'puzzle', 'worksheet', 'pdf', 'png'],
    instructions: [
      'Enter one or more words or phrases (one per line).',
      'Select difficulty to control tile shuffling and optional hint letters.',
      'Export the worksheet and solution key as PNG or PDF.',
    ],
    status: 'active',
    loader: () => import('../tools/puzzles/WordTilePuzzle'),
  },

  // J. PDF Tools (2)
  {
    id: 35,
    name: 'PDF Duplicator',
    slug: 'pdf-duplicator',
    category: 'pdf-tools',
    subcategory: 'Organize',
    description: 'Duplicate selected pages of any PDF multiple times and download the updated document locally.',
    icon: Files,
    keywords: ['pdf', 'duplicate', 'repeat', 'pages', 'copy', 'local'],
    instructions: [
      'Upload a PDF file (max 30 MB). Everything is processed privately on your device.',
      'Specify which page numbers or ranges to duplicate (e.g. 1, 3-4) and the copy count.',
      'Click Build Duplicated PDF and download your new document.',
    ],
    status: 'active',
    loader: () => import('../tools/pdf/PdfDuplicator'),
  },
  {
    id: 36,
    name: 'Merge PDF',
    slug: 'merge-pdf',
    category: 'pdf-tools',
    subcategory: 'Organize',
    description: 'Combine multiple PDFs in custom drag-and-drop order right inside your browser without uploading.',
    icon: FilePlus2,
    keywords: ['pdf', 'merge', 'combine', 'join', 'drag', 'drop', 'local'],
    instructions: [
      'Select or drop two or more PDF files (up to 30 MB each).',
      'Drag rows (or use the up/down buttons) to reorder files.',
      'Click Merge PDFs and download the combined document.',
    ],
    status: 'active',
    loader: () => import('../tools/pdf/MergePdf'),
  },

  // K. Barcode Related Tools (2)
  {
    id: 37,
    name: 'Barcode Generator',
    slug: 'barcode-generator',
    category: 'barcode-qr-tools',
    description: 'Generate scannable CODE128, EAN-13, EAN-8, and UPC-A barcodes with custom colors and PNG/SVG export.',
    icon: Barcode,
    keywords: ['barcode', 'code128', 'ean13', 'ean8', 'upca', 'svg', 'png'],
    instructions: [
      'Choose a barcode format (CODE128, EAN-13, EAN-8, or UPC-A) and enter valid data.',
      'Customize bar width, height, foreground/background colors, and text label visibility.',
      'Download the crisp vector SVG or raster PNG.',
    ],
    status: 'active',
    loader: () => import('../tools/barcode/BarcodeGenerator'),
  },
  {
    id: 38,
    name: 'QR Code Generator',
    slug: 'qr-code-generator',
    category: 'barcode-qr-tools',
    description: 'Create QR codes for URLs, text, email, WiFi, or phone numbers with custom colors, center logo, and PNG/SVG export.',
    icon: QrCode,
    aliases: ['QR Generator','Create QR Code'],
    keywords: ['qr', 'qrcode', 'wifi', 'url', 'email', 'phone', 'logo', 'svg', 'png', 'qr code', 'scan', 'barcode'],
    instructions: [
      'Pick a payload type (Text/URL, Email, WiFi, or Phone) and fill in the fields.',
      'Customize foreground color, background color, dimensions, and optional center logo image.',
      'Download the finished QR code as PNG or SVG.',
    ],
    status: 'active',
    loader: () => import('../tools/barcode/QrCodeGenerator'),
  },

  // L. Network Tools (1)
  {
    id: 39,
    name: 'What Is My IP Address',
    slug: 'what-is-my-ip',
    category: 'network-tools',
    description: 'Check your public IPv4/IPv6 address, ISP, and approximate region without storing any user data.',
    icon: Wifi,
    keywords: ['ip', 'ipv4', 'ipv6', 'address', 'isp', 'network', 'lookup'],
    instructions: [
      'Your public IPv4 and IPv6 addresses are queried live directly from your browser.',
      'ISP and approximate location are displayed when returned by the lookup provider.',
      'Click Refresh to re-check or Copy to copy your IP address. No data is stored.',
    ],
    status: 'active',
    loader: () => import('../tools/network/WhatIsMyIp'),
  },

  // M. Color Tools (2)
  {
    id: 40,
    name: 'Color Picker',
    slug: 'color-picker',
    category: 'color-tools',
    description: 'Pick colors visually, inspect HEX, RGB, and HSL values, copy codes, and save favorite color palettes.',
    icon: Pipette,
    keywords: ['color', 'picker', 'hex', 'rgb', 'hsl', 'palette', 'swatch'],
    instructions: [
      'Use the native visual picker or fine-tune hue, saturation, and lightness sliders.',
      'Copy HEX, RGB, or HSL values with one click.',
      'Save colors to your local favorite palette for quick reuse.',
    ],
    status: 'active',
    loader: () => import('../tools/color/ColorPickerTool'),
  },
  {
    id: 41,
    name: 'RGB to HEX',
    slug: 'rgb-to-hex',
    category: 'color-tools',
    description: 'Convert bidirectionally between RGB channels and HEX codes with live color preview and copy buttons.',
    icon: Palette,
    keywords: ['rgb', 'hex', 'color', 'converter', 'css', 'palette'],
    instructions: [
      'Enter R, G, and B values (0–255) to compute the corresponding HEX code.',
      'Or edit the HEX field directly to update the R, G, and B channels in real time.',
      'Copy either format straight into your CSS or design tool.',
    ],
    status: 'active',
    loader: () => import('../tools/color/RgbToHex'),
  },

  // N. Unit Converters (10)
  {
    id: 42,
    name: 'Length Converter',
    slug: 'length-converter',
    category: 'unit-converters',
    description: 'Convert between mm, cm, m, km, inch, foot, yard, and mile with instant multi-unit output.',
    icon: Ruler,
    keywords: ['length', 'distance', 'mm', 'cm', 'meter', 'km', 'inch', 'foot', 'yard', 'mile'],
    instructions: [
      'Enter a numeric value and select the source unit.',
      'Choose a target unit or inspect the full reference table of all length units.',
      'Use the swap button to reverse conversion direction instantly.',
    ],
    status: 'active',
    loader: () => import('../tools/converters/LengthConverter'),
  },
  {
    id: 43,
    name: 'Area Converter',
    slug: 'area-converter',
    category: 'unit-converters',
    description: 'Convert surface area across mm², cm², m², km², hectare, acre, and square feet.',
    icon: Maximize2,
    keywords: ['area', 'surface', 'hectare', 'acre', 'sqft', 'm2', 'km2'],
    instructions: [
      'Type any area measurement and choose its unit.',
      'Review the exact conversion result and compare all supported area units below.',
    ],
    status: 'active',
    loader: () => import('../tools/converters/AreaConverter'),
  },
  {
    id: 44,
    name: 'Mass Converter',
    slug: 'mass-converter',
    category: 'unit-converters',
    description: 'Convert weight and mass between mg, g, kg, tonne, ounce, pound, and stone.',
    icon: Scale,
    keywords: ['mass', 'weight', 'mg', 'gram', 'kg', 'tonne', 'ounce', 'pound', 'stone'],
    instructions: [
      'Enter the weight value and pick its starting unit.',
      'Copy the converted value or browse the complete metric/imperial table.',
    ],
    status: 'active',
    loader: () => import('../tools/converters/MassConverter'),
  },
  {
    id: 45,
    name: 'Volume Converter',
    slug: 'volume-converter',
    category: 'unit-converters',
    description: 'Convert liquid and dry volume across ml, liter, m³, teaspoon, tablespoon, cup, and US gallon.',
    icon: Beaker,
    keywords: ['volume', 'capacity', 'ml', 'liter', 'gallon', 'cup', 'teaspoon', 'tablespoon', 'm3'],
    instructions: [
      'Enter a volume figure and choose its unit.',
      'View accurate US/metric conversions across every supported cooking and engineering unit.',
    ],
    status: 'active',
    loader: () => import('../tools/converters/VolumeConverter'),
  },
  {
    id: 46,
    name: 'Temperature Converter',
    slug: 'temperature-converter',
    category: 'unit-converters',
    description: 'Convert accurately between Celsius (°C), Fahrenheit (°F), and Kelvin (K).',
    icon: Thermometer,
    aliases: ['Celsius to Fahrenheit','Temp Converter'],
    keywords: ['temperature', 'celsius', 'fahrenheit', 'kelvin', 'weather', 'heat', 'temp', 'c to f', 'f to c'],
    instructions: [
      'Enter a temperature and select Celsius, Fahrenheit, or Kelvin.',
      'Values below absolute zero are flagged with a helpful notice.',
    ],
    status: 'active',
    loader: () => import('../tools/converters/TemperatureConverter'),
  },
  {
    id: 47,
    name: 'Time Converter',
    slug: 'time-converter',
    category: 'unit-converters',
    description: 'Convert durations across millisecond, second, minute, hour, day, week, and year.',
    icon: Timer,
    keywords: ['time', 'duration', 'millisecond', 'second', 'minute', 'hour', 'day', 'week', 'year'],
    instructions: [
      'Enter a time duration and select the input unit.',
      'Compare equivalent values from milliseconds through standard 365-day years.',
    ],
    status: 'active',
    loader: () => import('../tools/converters/TimeConverter'),
  },
  {
    id: 48,
    name: 'Angle Converter',
    slug: 'angle-converter',
    category: 'unit-converters',
    description: 'Convert plane angles between degree, radian, gradian, arcminute, and arcsecond.',
    icon: Compass,
    keywords: ['angle', 'degree', 'radian', 'gradian', 'arcminute', 'arcsecond', 'trigonometry'],
    instructions: [
      'Input any angle measurement and choose its source unit.',
      'Inspect exact conversions across degrees, radians, gradians, and arc units.',
    ],
    status: 'active',
    loader: () => import('../tools/converters/AngleConverter'),
  },
  {
    id: 49,
    name: 'Speed Converter',
    slug: 'speed-converter',
    category: 'unit-converters',
    description: 'Convert velocity across m/s, km/h, mph, knot, and ft/s.',
    icon: Gauge,
    keywords: ['speed', 'velocity', 'mph', 'kmh', 'knot', 'fps', 'ms'],
    instructions: [
      'Enter a speed value and select the unit.',
      'Review equivalent speeds for road, aviation, marine, and physics contexts.',
    ],
    status: 'active',
    loader: () => import('../tools/converters/SpeedConverter'),
  },
  {
    id: 50,
    name: 'Voltage Converter',
    slug: 'voltage-converter',
    category: 'unit-converters',
    description: 'Convert electric potential between microvolt (µV), millivolt (mV), volt (V), and kilovolt (kV).',
    icon: Zap,
    keywords: ['voltage', 'volt', 'millivolt', 'kilovolt', 'microvolt', 'electric'],
    instructions: [
      'Enter a voltage measurement and pick the scale prefix.',
      'View precise conversions across microvolts, millivolts, volts, and kilovolts.',
    ],
    status: 'active',
    loader: () => import('../tools/converters/VoltageConverter'),
  },
  {
    id: 51,
    name: 'Digital Converter',
    slug: 'digital-converter',
    category: 'unit-converters',
    description: 'Convert data sizes across Bit, Byte, decimal KB–PB (base-1000), and binary KiB–TiB (base-1024).',
    icon: HardDrive,
    keywords: ['digital', 'data', 'storage', 'bit', 'byte', 'kb', 'mb', 'gb', 'tb', 'pb', 'kib', 'mib', 'gib', 'tib'],
    instructions: [
      'Enter a storage or bandwidth quantity and pick its exact unit.',
      'Decimal SI units (KB = 1,000 B) and Binary IEC units (KiB = 1,024 B) are clearly distinguished.',
    ],
    status: 'active',
    loader: () => import('../tools/converters/DigitalConverter'),
  },

  // J2. Additional PDF Tools (7)
  {
    id: 52,
    name: 'Split PDF',
    slug: 'split-pdf',
    category: 'pdf-tools',
    subcategory: 'Organize',
    description: 'Split a PDF by page ranges, extract individual pages, or group pages into separate PDF downloads.',
    icon: Scissors,
    keywords: ['pdf', 'split', 'extract', 'pages', 'range', 'separate', 'zip'],
    instructions: [
      'Upload a PDF document (max 30 MB). Processing happens locally in your browser.',
      'Choose a split mode: extract a range, split every page into its own PDF, or define custom groups.',
      'Preview the total page count and download your resulting PDF or ZIP archive.',
    ],
    status: 'active',
    loader: () => import('../tools/pdf/SplitPdf'),
  },
  {
    id: 53,
    name: 'Compress PDF',
    slug: 'compress-pdf',
    category: 'pdf-tools',
    subcategory: 'Compress & Optimize',
    description: 'Reduce PDF file size using Low, Medium, or High optimization levels with before/after size comparison.',
    icon: Minimize2,
    keywords: ['pdf', 'compress', 'shrink', 'optimize', 'reduce', 'size', 'smaller'],
    instructions: [
      'Upload a PDF document (max 30 MB).',
      'Pick Low (light structural optimization), Medium, or High compression level.',
      'Review original size, compressed size, and savings percentage before downloading.',
    ],
    status: 'active',
    loader: () => import('../tools/pdf/CompressPdf'),
  },
  {
    id: 54,
    name: 'Edit PDF',
    slug: 'edit-pdf',
    category: 'pdf-tools',
    subcategory: 'Edit',
    description: 'Preview pages, add text, images, shapes, or page numbers, rotate or delete pages, and export PDF.',
    icon: FilePenLine,
    keywords: ['pdf', 'edit', 'annotate', 'text', 'shape', 'image', 'rotate', 'delete', 'page numbers'],
    instructions: [
      'Upload a PDF file to render live page previews.',
      'Use the toolbar to add text labels, rectangles/circles, images, page numbers, rotate, or delete pages.',
      'Export the modified PDF directly to your device.',
    ],
    status: 'active',
    loader: () => import('../tools/pdf/EditPdf'),
  },
  {
    id: 55,
    name: 'Sign PDF',
    slug: 'sign-pdf',
    category: 'pdf-tools',
    subcategory: 'Edit',
    description: 'Draw, type, or upload a visual signature, position and resize it on any page, and download your signed PDF.',
    icon: PenTool,
    keywords: ['pdf', 'sign', 'signature', 'draw', 'handwritten', 'visual'],
    instructions: [
      'Upload a PDF document and choose the page to sign.',
      'Create a signature by drawing, typing your name, or uploading a signature image.',
      'Position and resize the signature on the page preview, then export. Note: this creates a visual signature, not a PKI certificate.',
    ],
    status: 'active',
    loader: () => import('../tools/pdf/SignPdf'),
  },
  {
    id: 56,
    name: 'PDF Converter',
    slug: 'pdf-converter',
    category: 'pdf-tools',
    subcategory: 'Convert from PDF',
    description: 'Convert PDF documents into DOCX, TXT, PNG, JPG, or HTML right in the browser with layout notices.',
    icon: ArrowRightLeft,
    keywords: ['pdf', 'convert', 'docx', 'word', 'txt', 'png', 'jpg', 'html', 'converter'],
    instructions: [
      'Upload a PDF file (max 25 MB).',
      'Select your target format: DOCX, TXT, PNG, JPG, or HTML.',
      'Review the layout notice (complex multi-column layouts may shift in text/DOCX exports) and download your file.',
    ],
    status: 'active',
    loader: () => import('../tools/pdf/PdfConverter'),
  },
  {
    id: 57,
    name: 'PDF to Images',
    slug: 'pdf-to-images',
    category: 'pdf-tools',
    subcategory: 'Convert from PDF',
    description: 'Render selected PDF pages as high-resolution PNG or JPG images with custom DPI and ZIP download.',
    icon: Images,
    aliases: ['PDF to JPG','PDF to PNG','PDF to JPEG'],
    keywords: ['pdf', 'images', 'png', 'jpg', 'dpi', 'zip', 'render', 'convert', 'pdf to jpg', 'pdf to png', 'jpeg', 'image', 'export'],
    instructions: [
      'Upload a PDF file and choose PNG or JPG output format and DPI resolution.',
      'Select specific pages or leave all pages selected.',
      'Download individual images or grab every rendered page at once as a ZIP file.',
    ],
    status: 'active',
    loader: () => import('../tools/pdf/PdfToImages'),
  },
  {
    id: 58,
    name: 'Straighten Scans',
    slug: 'straighten-scans',
    category: 'pdf-tools',
    subcategory: 'Edit',
    description: 'Auto-detect tilt angle and straighten skewed scanned images or PDF pages with manual fine-tuning.',
    icon: ScanLine,
    keywords: ['pdf', 'scan', 'straighten', 'deskew', 'rotate', 'image', 'tilt'],
    instructions: [
      'Upload scanned image files (PNG/JPG) or a multi-page scanned PDF.',
      'Run Auto-Detect Skew or manually adjust rotation angle per page while comparing before/after previews.',
      'Export the straightened pages as a clean PDF or individual PNG image.',
    ],
    status: 'active',
    loader: () => import('../tools/pdf/StraightenScans'),
  },

  // O. CREATE Tools (9)
  {
    id: 59,
    name: 'Create PDF',
    slug: 'create-pdf',
    category: 'create-tools',
    description: 'Generate clean A4 or Letter PDF documents from structured text with custom title, fonts, margins, header, and footer.',
    icon: FilePlus,
    keywords: ['create', 'pdf', 'generate', 'document', 'a4', 'letter', 'header', 'footer'],
    instructions: [
      'Enter a document title and body content.',
      'Customize page size (A4 or Letter), font family, margins, header, and footer.',
      'Preview the document layout and export a ready-to-share PDF.',
    ],
    status: 'active',
    loader: () => import('../tools/create/CreatePdf'),
  },
  {
    id: 60,
    name: 'Write PDF',
    slug: 'write-pdf',
    category: 'create-tools',
    description: 'Write and format rich documents with bold, italic, lists, alignment, images, tables, and page numbers.',
    icon: FileType2,
    keywords: ['write', 'pdf', 'editor', 'rich text', 'document', 'table', 'formatting'],
    instructions: [
      'Compose inside the rich editor using the toolbar for bold, italic, underline, lists, alignment, images, and tables.',
      'Optionally enable automatic page numbering.',
      'Click Export PDF to render your formatted document into a multi-page PDF.',
    ],
    status: 'active',
    loader: () => import('../tools/create/WritePdf'),
  },
  {
    id: 61,
    name: 'Create PDF with a Camera',
    slug: 'camera-to-pdf',
    category: 'create-tools',
    description: 'Capture multi-page document scans with your camera, crop, tune brightness/contrast, reorder, and export PDF.',
    icon: Camera,
    keywords: ['camera', 'scan', 'pdf', 'capture', 'photo', 'document', 'mobile'],
    instructions: [
      'Allow camera access (or upload a photo fallback if no camera is available).',
      'Snap one or multiple document pages, then adjust crop margins, brightness, and contrast.',
      'Reorder captured pages and export a single multi-page PDF.',
    ],
    status: 'active',
    loader: () => import('../tools/create/CameraToPdf'),
  },
  {
    id: 62,
    name: 'Webpage to PDF',
    slug: 'webpage-to-pdf',
    category: 'create-tools',
    description: 'Convert saved webpage HTML or markup into A4/Letter PDFs with orientation, margins, headers, and footers.',
    icon: MonitorDown,
    keywords: ['webpage', 'url', 'html', 'pdf', 'print', 'save'],
    instructions: [
      'Paste webpage HTML source or upload a saved .html/.htm file (or inspect URL conversion notes).',
      'Configure paper size (A4 or Letter), Portrait/Landscape orientation, margins, and optional header/footer.',
      'Preview the formatted layout safely and export or print directly to PDF.',
    ],
    status: 'active',
    loader: () => import('../tools/create/WebpageToPdf'),
  },
  {
    id: 63,
    name: 'Images to PDF',
    slug: 'images-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'Images to PDF',
    description: 'Combine multiple images into a single PDF with drag-and-drop ordering, rotation, margins, and Fit/Fill modes.',
    icon: FileImage,
    keywords: ['images', 'jpg', 'png', 'pdf', 'combine', 'merge', 'convert', 'a4', 'letter'],
    instructions: [
      'Upload or drop multiple PNG, JPG, or WebP images.',
      'Drag to reorder images and rotate any page as needed.',
      'Pick A4, Letter, or custom page dimensions, orientation, margins, and Fit/Fill mode, then download PDF.',
    ],
    status: 'active',
    loader: () => import('../tools/create/ImagesToPdf'),
  },
  {
    id: 64,
    name: 'Create Photo Collage',
    slug: 'create-photo-collage',
    category: 'create-tools',
    description: 'Arrange multiple photos in stylish layouts with custom spacing, borders, colors, zoom/crop, and PNG/JPG/PDF export.',
    icon: LayoutPanelTop,
    keywords: ['collage', 'photo', 'grid', 'layout', 'images', 'png', 'jpg', 'pdf'],
    instructions: [
      'Upload multiple photos and pick a collage layout preset.',
      'Reorder images via swap/drag, adjust gap spacing, border radius, background color, and zoom per slot.',
      'Download your finished collage as PNG, JPG, or PDF.',
    ],
    status: 'active',
    loader: () => import('../tools/create/CreatePhotoCollage'),
  },
  {
    id: 65,
    name: 'Create Card',
    slug: 'create-card',
    category: 'create-tools',
    description: 'Design birthday, thank-you, congratulations, Christmas, and holiday cards with custom text, images, and colors.',
    icon: PartyPopper,
    keywords: ['card', 'greeting', 'birthday', 'christmas', 'holiday', 'thank you', 'pdf', 'png'],
    instructions: [
      'Pick an occasion template (Birthday, Thank You, Congratulations, Christmas, or Holiday).',
      'Customize headline, message, sender name, optional photo, fonts, and color scheme.',
      'Export your card as high-resolution PNG, JPG, or printable PDF.',
    ],
    status: 'active',
    loader: () => import('../tools/create/CreateCard'),
  },
  {
    id: 66,
    name: 'Create PDF Form',
    slug: 'create-pdf-form',
    category: 'create-tools',
    description: 'Build interactive fillable PDF forms with text inputs, checkboxes, radio groups, dropdowns, dates, and signature boxes.',
    icon: FormInput,
    keywords: ['pdf', 'form', 'fillable', 'interactive', 'checkbox', 'dropdown', 'radio', 'acroform'],
    instructions: [
      'Add fields: text, checkbox, radio button, dropdown, date field, or signature box.',
      'Adjust field label, position, width, height, and options directly on the page layout.',
      'Export a real interactive AcroForm PDF built with pdf-lib.',
    ],
    status: 'active',
    loader: () => import('../tools/create/CreatePdfForm'),
  },
  {
    id: 67,
    name: 'Create PDF Job Application',
    slug: 'create-pdf-job-application',
    category: 'create-tools',
    description: 'Create clean English or Vietnamese resumes/CVs with live preview, multiple templates, and instant PDF export.',
    icon: FileUser,
    keywords: ['resume', 'cv', 'job', 'application', 'pdf', 'vietnamese', 'english', 'template'],
    instructions: [
      'Choose English or Vietnamese labels and select a resume template.',
      'Fill in personal info, contact details, objective, experience, education, skills, and certifications.',
      'Review the live preview and export a crisp printable PDF resume.',
    ],
    status: 'active',
    loader: () => import('../tools/create/CreateJobApplication'),
  },
  // L. CONVERT TO PDF (30 new unique tools + existing images-to-pdf cross-referenced in CategoryPage)
  {
    id: 68,
    name: 'Convert to PDF',
    slug: 'convert-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'Office Documents',
    description: 'Auto-detect documents, spreadsheets, presentations, ebooks, emails, and images to convert them into clean PDFs.',
    icon: FileOutput,
    badgeText: 'AUTO',
    acceptedFormats: ['PDF'],
    keywords: ['convert', 'pdf', 'all', 'auto', 'document', 'image', 'office', 'batch'],
    instructions: [
      'Drop one or more supported files into the upload area.',
      'The converter detects each file format automatically and routes it to the matching engine.',
      'Adjust page size or orientation, optionally enable Merge, and click Convert to PDF.',
      'Preview every generated PDF page directly in your browser and download the result.',
    ],
    faq: [
      { q: 'Are my files uploaded to a remote server?', a: 'No. Supported formats convert locally inside your browser so your documents remain private.' },
      { q: 'Can I convert multiple files at once?', a: 'Yes. You can batch convert multiple files and optionally merge all successful outputs into one PDF.' },
    ],
    status: 'active',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.ConvertToPdfAuto })),
  },
  {
    id: 69,
    name: 'Word to PDF',
    slug: 'word-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'Office Documents',
    description: 'Convert Microsoft Word (.docx and legacy .doc) documents into clean, printable PDF files right in your browser.',
    icon: FileText,
    badgeText: 'W',
    acceptedFormats: ['DOCX','DOC'],
    aliases: ['DOCX to PDF','DOC to PDF','Convert Word to PDF'],
    keywords: ['word', 'doc', 'docx', 'pdf', 'microsoft', 'document', 'converter', 'microsoft word', 'convert docx'],
    instructions: [
      'Upload one or more Word (.docx) documents.',
      'Choose your target paper size (A4, US Letter, Legal) and orientation.',
      'Click Convert to PDF, inspect the rendered pages in Preview, and download.',
    ],
    faq: [
      { q: 'Does legacy .doc work in the browser?', a: 'Binary .doc files require a server-side LibreOffice backend. Save them as .docx for instant local conversion with full Unicode support.' },
    ],
    status: 'active',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.WordToPdf })),
  },
  {
    id: 70,
    name: 'PowerPoint to PDF',
    slug: 'powerpoint-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'Office Documents',
    description: 'Convert PowerPoint (.pptx and legacy .ppt) slide decks into landscape PDF documents locally.',
    icon: Presentation,
    badgeText: 'P',
    acceptedFormats: ['PPTX','PPT'],
    aliases: ['PPTX to PDF','PPT to PDF','Slides to PDF'],
    keywords: ['powerpoint', 'ppt', 'pptx', 'slides', 'presentation', 'pdf'],
    instructions: [
      'Upload a PowerPoint (.pptx) presentation.',
      'Select landscape or portrait orientation and paper size.',
      'Click Convert to PDF to generate one PDF page per slide.',
    ],
    faq: [
      { q: 'Are embedded slide images preserved?', a: 'Yes, images embedded inside PPTX slides are extracted locally and rendered on their corresponding PDF pages.' },
    ],
    status: 'active',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.PowerPointToPdf })),
  },
  {
    id: 71,
    name: 'Excel to PDF',
    slug: 'excel-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'Office Documents',
    description: 'Convert Excel (.xlsx and legacy .xls) spreadsheets into formatted multi-page PDF tables locally.',
    icon: Table2,
    badgeText: 'X',
    acceptedFormats: ['XLSX','XLS'],
    aliases: ['XLSX to PDF','XLS to PDF','Spreadsheet to PDF'],
    keywords: ['excel', 'xls', 'xlsx', 'spreadsheet', 'sheet', 'table', 'pdf', 'workbook'],
    instructions: [
      'Upload an Excel (.xlsx) workbook.',
      'Check which sheets to export, choose orientation, adjust zoom scale, and toggle Fit to Page.',
      'Click Convert to PDF to export formatted multi-page tables.',
    ],
    faq: [
      { q: 'Can I select specific worksheets?', a: 'Yes. After uploading a workbook, all detected sheets appear as checkboxes so you can export only what you need.' },
    ],
    status: 'active',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.ExcelToPdf })),
  },
  {
    id: 72,
    name: 'Publisher to PDF',
    slug: 'publisher-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'Office Documents',
    description: 'Validate Microsoft Publisher (.pub) files and inspect conversion options with honest browser-limitation guidance.',
    icon: Newspaper,
    badgeText: 'PUB',
    acceptedFormats: ['PUB'],
    aliases: ['PUB to PDF','Convert Publisher to PDF'],
    keywords: ['publisher', 'pub', 'microsoft', 'layout', 'pdf', 'brochure', 'desktop publishing'],
    instructions: [
      'Upload a .pub file to verify its binary Publisher signature.',
      'Because .pub uses a proprietary layout format requiring LibreOffice (libmspub), follow the guidance to export PDF/DOCX or connect a backend converter.',
    ],
    status: 'partial',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.PublisherToPdf })),
  },
  {
    id: 73,
    name: 'JPG to PDF',
    slug: 'jpg-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'Images to PDF',
    description: 'Convert one or multiple JPG/JPEG photos into crisp PDF documents with aspect-ratio preservation, rotation, and reordering.',
    icon: ImagePlus,
    badgeText: 'JPG',
    acceptedFormats: ['JPG', 'JPEG'],
    keywords: ['jpg', 'jpeg', 'photo', 'image', 'pdf', 'merge'],
    instructions: [
      'Drop one or more JPG/JPEG images.',
      'Reorder or rotate photos if needed, and pick Fit to Image, A4, Letter, or Legal.',
      'Optionally merge all photos into one PDF and download immediately.',
    ],
    faq: [
      { q: 'Can I combine multiple JPG files into one PDF?', a: 'Yes. Toggle "Merge all converted files into a single PDF" when uploading two or more images.' },
    ],
    status: 'active',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.JpgToPdf })),
  },
  {
    id: 74,
    name: 'PNG to PDF',
    slug: 'png-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'Images to PDF',
    description: 'Convert transparent or opaque PNG images to PDF with a custom page background color picker and aspect-ratio lock.',
    icon: ImageDown,
    badgeText: 'PNG',
    acceptedFormats: ['PNG'],
    keywords: ['png', 'transparent', 'image', 'background', 'pdf'],
    instructions: [
      'Upload one or more PNG files (supports alpha transparency).',
      'Select your preferred PDF page background color to fill transparent regions cleanly.',
      'Click Convert to PDF, preview, and download.',
    ],
    status: 'active',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.PngToPdf })),
  },
  {
    id: 75,
    name: 'WEBP to PDF',
    slug: 'webp-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'Images to PDF',
    description: 'Convert modern WebP images to sharp, printable PDF documents with batch support and merge capability.',
    icon: Layers2,
    badgeText: 'WEBP',
    acceptedFormats: ['WEBP'],
    keywords: ['webp', 'image', 'web', 'convert', 'pdf'],
    instructions: [
      'Select or drop WebP image files.',
      'Configure page size, orientation, margin, and background color.',
      'Convert and download individual PDFs or a single merged document.',
    ],
    status: 'active',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.WebpToPdf })),
  },
  {
    id: 76,
    name: 'HEIC to PDF',
    slug: 'heic-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'Images to PDF',
    description: 'Convert iPhone HEIC and HEIF photos into standard PDF documents directly in your browser with batch merging.',
    icon: Smartphone,
    badgeText: 'HEIC',
    acceptedFormats: ['HEIC', 'HEIF'],
    keywords: ['heic', 'heif', 'iphone', 'apple', 'photo', 'pdf'],
    instructions: [
      'Upload one or more HEIC/HEIF photos from your iPhone or Mac.',
      'Wait briefly while the browser decodes each photo locally.',
      'Preview and download individual PDFs or one merged PDF.',
    ],
    faq: [
      { q: 'Does HEIC conversion send my iPhone photos anywhere?', a: 'No. Decoding runs client-side in your browser using a local HEIC decoder.' },
    ],
    status: 'active',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.HeicToPdf })),
  },
  {
    id: 77,
    name: 'SVG to PDF',
    slug: 'svg-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'Images to PDF',
    description: 'Convert SVG vector graphics into crisp high-DPI PDF pages (1×, 2×, 4× scale) with active-script sanitization.',
    icon: PenLine,
    badgeText: 'SVG',
    acceptedFormats: ['SVG'],
    keywords: ['svg', 'vector', 'graphic', 'dpi', 'pdf'],
    instructions: [
      'Upload one or more SVG files.',
      'Choose your render scale (1×, 2×, or 4× high DPI), page size, and background color.',
      'Click Convert to PDF to export clean, sanitized graphics.',
    ],
    status: 'active',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.SvgToPdf })),
  },
  {
    id: 78,
    name: 'TIFF to PDF',
    slug: 'tiff-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'Images to PDF',
    description: 'Decode single-page and multi-page TIFF scans into corresponding PDF pages with full local processing.',
    icon: GalleryVerticalEnd,
    badgeText: 'TIFF',
    acceptedFormats: ['TIFF', 'TIF'],
    keywords: ['tiff', 'tif', 'scan', 'multipage', 'pdf'],
    instructions: [
      'Upload single or multi-page TIFF files.',
      'Every frame inside the TIFF is decoded locally into its own PDF page.',
      'Preview every page and download the resulting PDF.',
    ],
    status: 'active',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.TiffToPdf })),
  },
  {
    id: 85,
    name: 'ODT to PDF',
    slug: 'odt-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'OpenDocument',
    description: 'Convert OpenDocument Text (.odt) files from LibreOffice or OpenOffice into structured PDF documents.',
    icon: FileSpreadsheet,
    badgeText: 'ODT',
    acceptedFormats: ['ODT'],
    keywords: ['odt', 'opendocument', 'libreoffice', 'writer', 'pdf'],
    instructions: [
      'Upload one or more .odt text documents.',
      'Headings, paragraphs, lists, tables, and embedded images are extracted locally.',
      'Click Convert to PDF, preview, and download.',
    ],
    status: 'active',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.OdtToPdf })),
  },
  {
    id: 86,
    name: 'ODG to PDF',
    slug: 'odg-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'OpenDocument',
    description: 'Convert OpenDocument Graphics (.odg) pages, text frames, and embedded images into PDF documents.',
    icon: Shapes,
    badgeText: 'ODG',
    acceptedFormats: ['ODG'],
    keywords: ['odg', 'opendocument', 'graphics', 'draw', 'pdf'],
    instructions: [
      'Upload an .odg drawing file.',
      'Choose landscape or portrait layout and paper size.',
      'Convert and download the multi-page PDF.',
    ],
    status: 'active',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.OdgToPdf })),
  },
  {
    id: 87,
    name: 'ODS to PDF',
    slug: 'ods-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'OpenDocument',
    description: 'Convert OpenDocument Spreadsheets (.ods) into formatted PDF tables with sheet selection and Fit to Page.',
    icon: FileArchive,
    badgeText: 'ODS',
    acceptedFormats: ['ODS'],
    keywords: ['ods', 'opendocument', 'calc', 'spreadsheet', 'pdf'],
    instructions: [
      'Upload an .ods workbook.',
      'Choose which sheets to include, adjust zoom scale, and toggle Fit to Page.',
      'Convert to PDF and download immediately.',
    ],
    status: 'active',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.OdsToPdf })),
  },
  {
    id: 88,
    name: 'ODP to PDF',
    slug: 'odp-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'OpenDocument',
    description: 'Convert OpenDocument Presentations (.odp) into clean one-slide-per-page PDF documents.',
    icon: BarChart3,
    badgeText: 'ODP',
    acceptedFormats: ['ODP'],
    keywords: ['odp', 'opendocument', 'impress', 'presentation', 'pdf'],
    instructions: [
      'Upload an .odp presentation file.',
      'Select landscape or portrait orientation.',
      'Click Convert to PDF to generate slide pages with embedded images.',
    ],
    status: 'active',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.OdpToPdf })),
  },
  {
    id: 89,
    name: 'Text to PDF',
    slug: 'text-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'Text & E-Books',
    description: 'Convert plain text or uploaded TXT files into clean Unicode PDFs with full Vietnamese diacritic support.',
    icon: TextQuote,
    badgeText: 'TXT',
    acceptedFormats: ['TXT', 'LOG', 'CSV'],
    keywords: ['text', 'txt', 'unicode', 'vietnamese', 'pdf'],
    instructions: [
      'Type or paste text directly, or upload one or more .txt files.',
      'Customize font family, font size, margins, orientation, and paper size.',
      'Click Convert to PDF to produce a crisp multi-page PDF.',
    ],
    faq: [
      { q: 'Does Text to PDF support Vietnamese characters?', a: 'Yes. It renders text using full Unicode web fonts so Vietnamese diacritics remain crisp across every page.' },
    ],
    status: 'active',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.TextToPdf })),
  },
  {
    id: 90,
    name: 'RTF to PDF',
    slug: 'rtf-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'Text & E-Books',
    description: 'Parse Rich Text Format (.rtf) documents including Unicode escapes locally and convert them into paginated PDFs.',
    icon: BookText,
    badgeText: 'RTF',
    acceptedFormats: ['RTF'],
    keywords: ['rtf', 'rich text', 'wordpad', 'document', 'pdf'],
    instructions: [
      'Upload one or more valid .rtf documents.',
      'Control sequences and Unicode escapes are parsed locally into clean text paragraphs.',
      'Click Convert to PDF, preview, and download.',
    ],
    status: 'active',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.RtfToPdf })),
  },
  {
    id: 91,
    name: 'EPUB to PDF',
    slug: 'epub-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'Text & E-Books',
    description: 'Convert DRM-free EPUB ebooks into paginated multi-chapter PDF books preserving chapter order and embedded images.',
    icon: BookMarked,
    badgeText: 'EPUB',
    acceptedFormats: ['EPUB'],
    keywords: ['epub', 'ebook', 'book', 'chapter', 'kindle', 'pdf'],
    instructions: [
      'Upload a DRM-free .epub ebook.',
      'The converter reads the OPF spine order, extracts chapters and embedded images, and inserts page breaks between chapters.',
      'Preview and download the resulting multi-page PDF.',
    ],
    faq: [
      { q: 'Does EPUB to PDF support multi-chapter books?', a: 'Yes. Every chapter in the EPUB spine is converted in sequence with clean page breaks.' },
    ],
    status: 'active',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.EpubToPdf })),
  },
  {
    id: 92,
    name: 'Markdown to PDF',
    slug: 'markdown-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'Text & E-Books',
    description: 'Convert Markdown (.md) text or files with live safe preview, headings, tables, lists, code blocks, and theme selection.',
    icon: Code,
    badgeText: 'MD',
    acceptedFormats: ['MD', 'MARKDOWN'],
    keywords: ['markdown', 'md', 'gfm', 'table', 'code', 'pdf'],
    instructions: [
      'Write Markdown in the editor or upload one or more .md files.',
      'Inspect the live safe preview and select Modern, Classic, or Compact theme.',
      'Click Convert to PDF to export a styled multi-page PDF.',
    ],
    faq: [
      { q: 'Are tables and code blocks rendered cleanly?', a: 'Yes. GFM tables, fenced code blocks, headings, blockquotes, and lists are formatted directly onto PDF pages.' },
    ],
    status: 'active',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.MarkdownToPdf })),
  },
  {
    id: 94,
    name: 'UDF to PDF',
    slug: 'udf-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'Fixed Layout & Email',
    description: 'Inspect UDF files and convert supported UYAP XML or UTF-8 text documents while rejecting unsupported binary disc images.',
    icon: Database,
    badgeText: 'UDF',
    acceptedFormats: ['UDF'],
    keywords: ['udf', 'uyap', 'xml', 'document', 'pdf'],
    instructions: [
      'Upload a .udf file to check its internal structure.',
      'Compatible ZIP XML (content.xml) and UTF-8 text documents convert locally; binary disc images are rejected honestly.',
    ],
    status: 'partial',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.UdfToPdf })),
  },
  {
    id: 95,
    name: 'OFD to PDF',
    slug: 'ofd-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'Fixed Layout & Email',
    description: 'Validate OFD fixed-layout archives (OFD.xml) and convert readable text layers into PDF documents locally.',
    icon: Stamp,
    badgeText: 'OFD',
    acceptedFormats: ['OFD'],
    keywords: ['ofd', 'fixed layout', 'invoice', 'china', 'pdf'],
    instructions: [
      'Upload an .ofd archive.',
      'The converter checks for OFD.xml and extracts page TextCode layers into PDF pages.',
    ],
    status: 'active',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.OfdToPdf })),
  },
  {
    id: 96,
    name: 'XPS to PDF',
    slug: 'xps-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'Fixed Layout & Email',
    description: 'Convert XPS and OXPS fixed-page documents locally by parsing FixedPage XML glyphs and embedded images.',
    icon: LayoutTemplate,
    badgeText: 'XPS',
    acceptedFormats: ['XPS', 'OXPS'],
    keywords: ['xps', 'oxps', 'fixed page', 'microsoft', 'pdf'],
    instructions: [
      'Upload an .xps or .oxps file.',
      'Every FixedPage XML entry is rendered locally onto high-resolution PDF pages.',
    ],
    status: 'active',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.XpsToPdf })),
  },
  {
    id: 97,
    name: 'EML to PDF',
    slug: 'eml-to-pdf',
    category: 'convert-to-pdf',
    subcategory: 'Fixed Layout & Email',
    description: 'Convert saved .eml emails to PDF with sender, recipient, subject, date, safe HTML body parsing, and optional attached images.',
    icon: Mail,
    badgeText: 'EML',
    acceptedFormats: ['EML'],
    keywords: ['eml', 'email', 'mime', 'rfc822', 'message', 'pdf'],
    instructions: [
      'Upload an .eml email message.',
      'By default, attached image files are NOT embedded unless you check "Include attached images".',
      'Click Convert to PDF to export formatted headers and message body.',
    ],
    faq: [
      { q: 'Are email attachments embedded automatically?', a: 'No. Non-inline attached images remain excluded unless you explicitly enable the checkbox.' },
    ],
    status: 'active',
    loader: () => import('../tools/convert/ConvertToPdfTool').then((m) => ({ default: m.EmlToPdf })),
  },
  ...SUITE_TOOLS,
  ...NETWORK_TOOLS,
  ...SECURITY_TOOLS,
  ...KDP_TOOLS,
  ...PUZZLE_GAME_TOOLS,
  ...COLOR_TOOLS,
  ...PROGRAMMING_TOOLS,
  ...TEXT_TOOLS,
];

/**
 * Single source of truth: every category, search, favorite, recent, and related lookup reads from TOOL_REGISTRY.
 */
export const TOOL_REGISTRY: ToolRegistryEntry[] = buildToolRegistry(RAW_TOOLS);
export const TOOLS: ToolRegistryEntry[] = TOOL_REGISTRY;

export const SUBCATEGORIES: ToolSubcategory[] = buildSubcategories(TOOL_REGISTRY);

export const TOOL_BY_SLUG: Record<string, ToolRegistryEntry> = TOOL_REGISTRY.reduce(
  (acc, tool) => {
    acc[tool.slug] = tool;
    return acc;
  },
  {} as Record<string, ToolRegistryEntry>
);

export const TOOL_BY_ID: Record<number, ToolRegistryEntry> = TOOL_REGISTRY.reduce(
  (acc, tool) => {
    acc[tool.id] = tool;
    return acc;
  },
  {} as Record<number, ToolRegistryEntry>
);

export function getToolsByCategory(categoryId: CategoryId): ToolRegistryEntry[] {
  return TOOL_REGISTRY.filter((tool) => tool.categoryId === categoryId);
}

export function getSubcategories(categoryId: CategoryId): string[] {
  return getSubcategoriesForCategory(SUBCATEGORIES, categoryId).map((s) => s.name);
}

export function getSubcategoriesWithMeta(categoryId: CategoryId): ToolSubcategory[] {
  return getSubcategoriesForCategory(SUBCATEGORIES, categoryId);
}

export function getRelatedTools(tool: ToolDefinition, limit = 4): ToolRegistryEntry[] {
  const seen = new Set<string>([tool.slug]);
  const out: ToolRegistryEntry[] = [];

  const pushUnique = (candidate?: ToolRegistryEntry) => {
    if (!candidate || seen.has(candidate.slug) || out.length >= limit) return;
    seen.add(candidate.slug);
    out.push(candidate);
  };

  // 1. Explicit curated relatedToolIds first
  const entry = TOOL_BY_SLUG[tool.slug];
  if (entry?.relatedToolIds?.length) {
    for (const id of entry.relatedToolIds) pushUnique(TOOL_BY_ID[id]);
  }

  // 2. Same subcategory
  const targetSubId = entry?.subcategoryId;
  if (targetSubId) {
    for (const t of TOOL_REGISTRY) {
      if (t.categoryId === tool.category && t.subcategoryId === targetSubId) pushUnique(t);
    }
  }

  // 3. Same category
  for (const t of TOOL_REGISTRY) {
    if (t.categoryId === tool.category) pushUnique(t);
  }

  // 4. Fallback to top global tools
  for (const t of TOOL_REGISTRY) {
    pushUnique(t);
  }

  return out;
}

export function searchTools(query: string): ToolRegistryEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return TOOL_REGISTRY;

  const tokens = q.split(/\s+/).filter(Boolean);
  const scored: { tool: ToolRegistryEntry; score: number }[] = [];

  for (const tool of TOOL_REGISTRY) {
    const name = tool.name.toLowerCase();
    const slug = tool.slug.toLowerCase();
    const desc = tool.description.toLowerCase();
    const cat = tool.categoryId.toLowerCase().replace(/-/g, ' ');
    const sub = tool.subcategory.toLowerCase();
    const aliases = (tool.aliases || []).map((a) => a.toLowerCase());
    const inFormats = (tool.acceptedFormats || []).map((f) => f.toLowerCase());
    const outFormats = tool.outputFormats.map((f) => f.toLowerCase());
    const keywords = tool.keywords.map((k) => k.toLowerCase());

    const haystack = [name, slug, desc, cat, sub, ...aliases, ...inFormats, ...outFormats, ...keywords].join(' ');
    if (!tokens.every((tok) => haystack.includes(tok))) continue;

    let score = 0;
    if (name === q) score += 120;
    else if (name.startsWith(q)) score += 70;
    else if (name.includes(q)) score += 45;

    if (aliases.some((a) => a === q)) score += 90;
    else if (aliases.some((a) => a.includes(q))) score += 40;

    if (inFormats.some((f) => f === q) || outFormats.some((f) => f === q)) score += 55;
    else if (inFormats.some((f) => f.includes(q)) || outFormats.some((f) => f.includes(q))) score += 25;

    if (slug === q) score += 80;
    else if (slug.includes(q)) score += 22;

    if (keywords.some((k) => k === q)) score += 32;
    else if (keywords.some((k) => k.includes(q))) score += 16;

    if (sub.includes(q)) score += 12;
    if (cat.includes(q)) score += 10;
    if (desc.includes(q)) score += 6;

    scored.push({ tool, score });
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      a.tool.displayOrder - b.tool.displayOrder ||
      a.tool.name.localeCompare(b.tool.name)
  );

  const seen = new Set<string>();
  const unique: ToolRegistryEntry[] = [];
  for (const item of scored) {
    if (!seen.has(item.tool.slug)) {
      seen.add(item.tool.slug);
      unique.push(item.tool);
    }
  }
  return unique;
}
