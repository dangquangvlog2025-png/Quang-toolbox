import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  Layers,
  Plus,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  createPrintCanvas,
  drawPrintHeader,
  exportCanvasesToPdf,
  exportCanvasPng,
  exportJsonData,
  exportTxtData,
} from '../../utils/puzzleExportHelpers';
import { PuzzleStudioActionBar } from '../../components/puzzles/PuzzleStudioControls';
import { copyToClipboard, cryptoRandomInt } from '../../utils/browser';
import { playPuzzleTone } from '../../utils/puzzleSoundFx';

function shuffleSecure<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ============================================================================
// TOOL 28: BINGO CARD GENERATOR (Unique Cards + Bulk PDF + Caller + KDP)
// ============================================================================

interface BingoCardData {
  id: number;
  size: number;
  headers: string[];
  cells: string[][];
}

const DEFAULT_BINGO_WORDS =
  'PLANET, COMET, ORBIT, ROCKET, GALAXY, STARLIGHT, NEBULA, ASTEROID, SATURN, ECLIPSE, METEOR, GRAVITY, COSMOS, LUNAR, SOLAR, CRATER, TELESCOPE, APOLLO, VOYAGER, HORIZON, QUASAR, PHOTON, AURORA, EQUINOX, PULSAR, ZENITH';

function buildUniqueBingoCards(params: {
  count: number;
  size: number;
  mode: 'classic-75' | 'number-range' | 'words';
  maxNum: number;
  wordsText: string;
  freeCenter: boolean;
}): { cards: BingoCardData[]; callPool: string[]; error?: string } {
  const { count, size, mode, maxNum, wordsText, freeCenter } = params;
  const totalSlots = size * size;
  const hasFree = freeCenter && size % 2 === 1;
  const needed = hasFree ? totalSlots - 1 : totalSlots;

  let headers = Array.from({ length: size }, (_, i) => `COL ${i + 1}`);
  let callPool: string[] = [];

  if (mode === 'classic-75' && size === 5) {
    headers = ['B', 'I', 'N', 'G', 'O'];
    for (let i = 1; i <= 75; i++) {
      const prefix = i <= 15 ? 'B' : i <= 30 ? 'I' : i <= 45 ? 'N' : i <= 60 ? 'G' : 'O';
      callPool.push(`${prefix}-${i}`);
    }
  } else if (mode === 'words') {
    const words = Array.from(
      new Set(
        wordsText
          .split(/[\n,]+/)
          .map((w) => w.trim())
          .filter(Boolean)
      )
    );
    if (words.length < needed) {
      return {
        cards: [],
        callPool: words,
        error: `Please provide at least ${needed} unique words/items for a ${size}×${size} card.`,
      };
    }
    callPool = words;
  } else {
    const effectiveMax = Math.max(needed, maxNum);
    callPool = Array.from({ length: effectiveMax }, (_, i) => String(i + 1));
  }

  const seenSigs = new Set<string>();
  const cards: BingoCardData[] = [];

  for (let attempt = 0; attempt < count * 12 && cards.length < count; attempt++) {
    const cells: string[][] = Array.from({ length: size }, () => Array(size).fill(''));
    const center = Math.floor(size / 2);

    if (mode === 'classic-75' && size === 5) {
      for (let c = 0; c < 5; c++) {
        const min = c * 15 + 1;
        const colNums = shuffleSecure(Array.from({ length: 15 }, (_, k) => String(min + k)));
        for (let r = 0; r < 5; r++) {
          cells[r][c] = hasFree && r === center && c === center ? 'FREE' : colNums[r];
        }
      }
    } else {
      const picked = shuffleSecure(callPool).slice(0, needed);
      let pIdx = 0;
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          cells[r][c] = hasFree && r === center && c === center ? 'FREE' : picked[pIdx++];
        }
      }
    }

    const sig = cells.flat().join('|');
    if (!seenSigs.has(sig)) {
      seenSigs.add(sig);
      cards.push({ id: cards.length + 1, size, headers, cells });
    }
  }

  return { cards, callPool };
}

function renderBingoCardCanvas(card: BingoCardData): HTMLCanvasElement {
  const { canvas, ctx } = createPrintCanvas(1200, 1450);
  const topY = drawPrintHeader(ctx, 1200, 'BINGO', `Card #${card.id}`);
  const cell = Math.floor(940 / card.size);
  const ox = Math.round((1200 - cell * card.size) / 2);
  const oy = topY + 75;

  // Column header band
  for (let c = 0; c < card.size; c++) {
    const x = ox + c * cell;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x, oy - 64, cell, 64);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, oy - 64, cell, 64);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(card.headers[c], x + cell / 2, oy - 32);
  }

  for (let r = 0; r < card.size; r++) {
    for (let c = 0; c < card.size; c++) {
      const val = card.cells[r][c];
      const x = ox + c * cell;
      const y = oy + r * cell;
      ctx.fillStyle = val === 'FREE' ? '#dbeafe' : '#ffffff';
      ctx.fillRect(x, y, cell, cell);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, cell, cell);

      ctx.fillStyle = val === 'FREE' ? '#1d4ed8' : '#0f172a';
      const fontSize = val.length > 8 ? Math.round(cell * 0.14) : val.length > 4 ? Math.round(cell * 0.2) : Math.round(cell * 0.34);
      ctx.font = `bold ${fontSize}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(val.slice(0, 14), x + cell / 2, y + cell / 2);
    }
  }
  return canvas;
}

export function BingoCardGeneratorTool() {
  const [mode, setMode] = useState<'classic-75' | 'number-range' | 'words'>('classic-75');
  const [size, setSize] = useState(5);
  const [maxNum, setMaxNum] = useState(75);
  const [wordsText, setWordsText] = useState(DEFAULT_BINGO_WORDS);
  const [cardCount, setCardCount] = useState(6);
  const [freeCenter, setFreeCenter] = useState(true);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [seed, setSeed] = useState(1);
  const [calledItems, setCalledItems] = useState<string[]>([]);

  const effectiveSize = mode === 'classic-75' ? 5 : size;

  const { cards, callPool, error } = useMemo(() => {
    void seed;
    return buildUniqueBingoCards({
      count: cardCount,
      size: effectiveSize,
      mode,
      maxNum,
      wordsText,
      freeCenter,
    });
  }, [cardCount, effectiveSize, freeCenter, maxNum, mode, seed, wordsText]);

  const activeCard = cards[Math.min(previewIdx, Math.max(0, cards.length - 1))];

  const drawNextCall = () => {
    const remaining = callPool.filter((c) => !calledItems.includes(c));
    if (remaining.length === 0) return;
    const pick = remaining[cryptoRandomInt(remaining.length)];
    setCalledItems((prev) => [pick, ...prev]);
    playPuzzleTone('match', true);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-4 space-y-4">
        <div className="space-y-1">
          <label htmlFor="bg-mode" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Bingo Type</label>
          <select id="bg-mode" value={mode} onChange={(e) => setMode(e.target.value as 'classic-75' | 'number-range' | 'words')} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100">
            <option value="classic-75">Classic 5×5 (1–75 B-I-N-G-O)</option>
            <option value="number-range">Custom Number Range</option>
            <option value="words">Custom Words / Vocabulary</option>
          </select>
        </div>

        {mode !== 'classic-75' && (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="bg-size" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Grid Size</label>
              <select id="bg-size" value={size} onChange={(e) => setSize(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100">
                <option value={3}>3 × 3</option>
                <option value={4}>4 × 4</option>
                <option value={5}>5 × 5</option>
              </select>
            </div>
            {mode === 'number-range' && (
              <div className="space-y-1">
                <label htmlFor="bg-max" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Max Number</label>
                <input id="bg-max" type="number" min={16} max={200} value={maxNum} onChange={(e) => setMaxNum(Number(e.target.value) || 50)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm text-slate-900 dark:text-slate-100" />
              </div>
            )}
          </div>
        )}

        {mode === 'words' && (
          <div className="space-y-1">
            <label htmlFor="bg-words" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Word Bank (comma or newline separated)</label>
            <textarea id="bg-words" rows={5} value={wordsText} onChange={(e) => setWordsText(e.target.value)} className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs text-slate-900 dark:text-slate-100" />
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 items-end">
          <div className="space-y-1">
            <label htmlFor="bg-count" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Unique Cards</label>
            <input id="bg-count" type="number" min={1} max={30} value={cardCount} onChange={(e) => setCardCount(Math.max(1, Math.min(30, Number(e.target.value) || 1)))} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm text-slate-900 dark:text-slate-100" />
          </div>
          {effectiveSize % 2 === 1 && (
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 pb-2 cursor-pointer">
              <input type="checkbox" checked={freeCenter} onChange={(e) => setFreeCenter(e.target.checked)} className="accent-blue-600" />
              FREE Center
            </label>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setSeed((s) => s + 1);
            setCalledItems([]);
          }}
          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" /> Generate {cardCount} Unique Cards
        </button>

        {cards.length > 0 && (
          <button
            type="button"
            onClick={() => exportCanvasesToPdf(`bingo-cards-${cards.length}.pdf`, cards.map(renderBingoCardCanvas))}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-semibold cursor-pointer"
          >
            <Layers className="w-4 h-4" /> Export All {cards.length} Cards as PDF
          </button>
        )}

        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Live Bingo Caller</span>
            <button type="button" onClick={() => setCalledItems([])} className="text-[11px] text-slate-500 hover:underline cursor-pointer">
              Reset
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={drawNextCall} className="flex-1 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer">
              Draw Call ({callPool.length - calledItems.length} left)
            </button>
            {calledItems[0] && (
              <span className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-mono text-sm font-bold">
                {calledItems[0]}
              </span>
            )}
          </div>
          {calledItems.length > 0 && (
            <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto pt-1">
              {calledItems.slice(0, 18).map((c) => (
                <span key={c} className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-[11px]">
                  {c}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="lg:col-span-8 space-y-4">
        {error && (
          <div className="p-3 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-xs text-amber-800 dark:text-amber-200">
            {error}
          </div>
        )}

        {activeCard && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={previewIdx === 0}
                  onClick={() => setPreviewIdx((i) => Math.max(0, i - 1))}
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium disabled:opacity-40 cursor-pointer"
                >
                  ← Prev
                </button>
                <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Card #{activeCard.id} of {cards.length}
                </span>
                <button
                  type="button"
                  disabled={previewIdx >= cards.length - 1}
                  onClick={() => setPreviewIdx((i) => Math.min(cards.length - 1, i + 1))}
                  className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium disabled:opacity-40 cursor-pointer"
                >
                  Next →
                </button>
              </div>

              <PuzzleStudioActionBar
                sourceTool="Bingo Card Generator"
                puzzleTitle={`Bingo Card #${activeCard.id}`}
                fileSlug={`bingo-card-${activeCard.id}`}
                buildPuzzleCanvas={() => renderBingoCardCanvas(activeCard)}
              />
            </div>

            <div className="max-w-lg mx-auto border-2 border-slate-900 dark:border-slate-400 rounded-xl overflow-hidden bg-white dark:bg-slate-950">
              <div
                className="grid bg-slate-900 text-white"
                style={{ gridTemplateColumns: `repeat(${activeCard.size}, minmax(0, 1fr))` }}
              >
                {activeCard.headers.map((h, i) => (
                  <div key={i} className="py-2.5 text-center font-display text-lg font-extrabold border-r border-slate-700 last:border-r-0">
                    {h}
                  </div>
                ))}
              </div>
              <div
                className="grid"
                style={{ gridTemplateColumns: `repeat(${activeCard.size}, minmax(0, 1fr))` }}
              >
                {activeCard.cells.map((row, r) =>
                  row.map((val, c) => {
                    const isCalled = calledItems.some(
                      (call) => call === val || call.endsWith(`-${val}`)
                    );
                    return (
                      <div
                        key={`${r}-${c}`}
                        className={`aspect-square p-1 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-center font-mono font-bold ${
                          val.length > 7 ? 'text-xs' : 'text-base sm:text-lg'
                        } ${
                          val === 'FREE'
                            ? 'bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300'
                            : isCalled
                            ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {val}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 29: RANDOM TEAM GENERATOR
// ============================================================================

interface TeamPlayer {
  name: string;
  skill: number;
}

export function RandomTeamGeneratorTool() {
  const [rawInput, setRawInput] = useState(
    'Minh Anh: 9\nQuoc Bao: 7\nThao Vy: 8\nDuc Huy: 6\nLinh Chi: 9\nHoang Nam: 5\nNgoc Han: 7\nGia Huy: 8'
  );
  const [splitBy, setSplitBy] = useState<'count' | 'size'>('count');
  const [teamCount, setTeamCount] = useState(2);
  const [teamSize, setTeamSize] = useState(4);
  const [balanced, setBalanced] = useState(true);
  const [prefix, setPrefix] = useState('Team');
  const [seed, setSeed] = useState(1);
  const [copied, setCopied] = useState(false);

  const players = useMemo<TeamPlayer[]>(() => {
    const seen = new Set<string>();
    const out: TeamPlayer[] = [];
    for (const line of rawInput.split('\n')) {
      const clean = line.trim();
      if (!clean) continue;
      const [namePart, skillPart] = clean.split(/[:|,]/);
      const name = (namePart || '').trim();
      if (!name || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      const parsedSkill = skillPart ? Number(skillPart.trim()) : 5;
      out.push({ name, skill: Number.isFinite(parsedSkill) ? parsedSkill : 5 });
    }
    return out;
  }, [rawInput]);

  const teams = useMemo(() => {
    void seed;
    if (players.length === 0) return [];
    const numTeams =
      splitBy === 'count'
        ? Math.max(1, Math.min(players.length, teamCount))
        : Math.max(1, Math.ceil(players.length / Math.max(1, teamSize)));
    const buckets: TeamPlayer[][] = Array.from({ length: numTeams }, () => []);

    const shuffled = shuffleSecure(players);
    if (balanced) {
      shuffled.sort((a, b) => b.skill - a.skill);
      // Snake draft assignment for fair skill sums
      shuffled.forEach((p, idx) => {
        const cycle = Math.floor(idx / numTeams);
        const slot = cycle % 2 === 0 ? idx % numTeams : numTeams - 1 - (idx % numTeams);
        buckets[slot].push(p);
      });
    } else {
      shuffled.forEach((p, idx) => buckets[idx % numTeams].push(p));
    }

    return buckets.map((members, i) => ({
      name: `${prefix.trim() || 'Team'} ${i + 1}`,
      members,
      totalSkill: members.reduce((s, m) => s + m.skill, 0),
    }));
  }, [balanced, players, prefix, seed, splitBy, teamCount, teamSize]);

  const summaryText = teams
    .map((t) => `${t.name} (${t.members.length}): ${t.members.map((m) => m.name).join(', ')}`)
    .join('\n');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-4 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="rt-names" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Participants (optional &ldquo;Name: Skill&rdquo; per line)
          </label>
          <textarea
            id="rt-names"
            rows={9}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="rt-split" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Split Mode</label>
            <select id="rt-split" value={splitBy} onChange={(e) => setSplitBy(e.target.value as 'count' | 'size')} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100">
              <option value="count">Number of Teams</option>
              <option value="size">Members per Team</option>
            </select>
          </div>
          {splitBy === 'count' ? (
            <div className="space-y-1">
              <label htmlFor="rt-cnt" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Teams</label>
              <input id="rt-cnt" type="number" min={1} max={24} value={teamCount} onChange={(e) => setTeamCount(Math.max(1, Number(e.target.value) || 2))} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm text-slate-900 dark:text-slate-100" />
            </div>
          ) : (
            <div className="space-y-1">
              <label htmlFor="rt-sz" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Size</label>
              <input id="rt-sz" type="number" min={1} max={50} value={teamSize} onChange={(e) => setTeamSize(Math.max(1, Number(e.target.value) || 3))} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm text-slate-900 dark:text-slate-100" />
            </div>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor="rt-prefix" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Team Name Prefix</label>
          <input id="rt-prefix" type="text" value={prefix} onChange={(e) => setPrefix(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100" />
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
          <input type="checkbox" checked={balanced} onChange={(e) => setBalanced(e.target.checked)} className="accent-blue-600" />
          Balance teams automatically by skill rating
        </label>

        <button
          type="button"
          onClick={() => setSeed((s) => s + 1)}
          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer"
        >
          <Shuffle className="w-4 h-4" /> Reshuffle Teams
        </button>
      </div>

      <div className="lg:col-span-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {players.length} unique participants across {teams.length} teams
          </span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={async () => {
                await copyToClipboard(summaryText);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> {copied ? 'Copied!' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={() => exportTxtData('teams.txt', summaryText)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> TXT
            </button>
            <button
              type="button"
              onClick={() => exportJsonData('teams.json', teams)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> JSON
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {teams.map((t) => (
            <div key={t.name} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <h3 className="font-bold text-slate-900 dark:text-white">{t.name}</h3>
                <span className="font-mono text-xs text-slate-500">
                  {t.members.length} members {balanced ? `· Skill ${t.totalSkill}` : ''}
                </span>
              </div>
              <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-200">
                {t.members.map((m, idx) => (
                  <li key={m.name} className="flex items-center justify-between">
                    <span>
                      <span className="font-mono text-xs text-slate-400 mr-2">{idx + 1}.</span>
                      {m.name}
                    </span>
                    {balanced && <span className="font-mono text-xs text-slate-400">★ {m.skill}</span>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 30: RANDOM NAME PICKER (Animated Wheel + Bulk Draw + Winner Removal)
// ============================================================================

const WHEEL_COLORS = ['#2563eb', '#059669', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#db2777', '#4f46e5'];

export function RandomNamePickerTool() {
  const [namesText, setNamesText] = useState('Alice\nBob\nCharlie\nDiana\nEthan\nFiona\nGeorge\nHannah');
  const [removeAfterPick, setRemoveAfterPick] = useState(false);
  const [bulkCount, setBulkCount] = useState(1);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winners, setWinners] = useState<string[]>([]);
  const [latestBatch, setLatestBatch] = useState<string[]>([]);
  const [soundOn, setSoundOn] = useState(true);

  const names = useMemo(
    () =>
      namesText
        .split('\n')
        .map((n) => n.trim())
        .filter(Boolean),
    [namesText]
  );

  const spinWheel = () => {
    if (spinning || names.length === 0) return;
    setSpinning(true);
    playPuzzleTone('tick', soundOn);

    const n = names.length;
    const pickedIdx = cryptoRandomInt(n);
    const sliceDeg = 360 / n;
    // Top pointer sits at 0deg (-90deg SVG coords); align center of pickedIdx slice under top pointer
    const targetSliceCenter = pickedIdx * sliceDeg + sliceDeg / 2;
    const desiredFinalMod = (360 - targetSliceCenter) % 360;
    const curMod = ((rotationDeg % 360) + 360) % 360;
    const delta = (desiredFinalMod - curMod + 360) % 360;
    const nextDeg = rotationDeg + 5 * 360 + delta;
    setRotationDeg(nextDeg);

    const drawList: string[] = [names[pickedIdx]];
    if (bulkCount > 1) {
      const others = shuffleSecure(names.filter((_, i) => i !== pickedIdx)).slice(0, bulkCount - 1);
      drawList.push(...others);
    }

    setTimeout(() => {
      setSpinning(false);
      setLatestBatch(drawList);
      setWinners((prev) => [...drawList, ...prev].slice(0, 50));
      playPuzzleTone('win', soundOn);
      if (removeAfterPick) {
        const pickedSet = new Set(drawList);
        const remaining = names.filter((nm) => !pickedSet.has(nm));
        setNamesText(remaining.join('\n'));
      }
    }, 2400);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-4 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="np-names" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Entries ({names.length})
          </label>
          <textarea
            id="np-names"
            rows={8}
            value={namesText}
            onChange={(e) => setNamesText(e.target.value)}
            className="w-full p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="grid grid-cols-2 gap-3 items-end">
          <div className="space-y-1">
            <label htmlFor="np-bulk" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Pick Count</label>
            <input id="np-bulk" type="number" min={1} max={10} value={bulkCount} onChange={(e) => setBulkCount(Math.max(1, Math.min(10, Number(e.target.value) || 1)))} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm text-slate-900 dark:text-slate-100" />
          </div>
          <button
            type="button"
            onClick={() => setSoundOn((s) => !s)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            Sound {soundOn ? 'On' : 'Off'}
          </button>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
          <input type="checkbox" checked={removeAfterPick} onChange={(e) => setRemoveAfterPick(e.target.checked)} className="accent-blue-600" />
          Remove winner(s) from wheel after spin
        </label>

        {winners.length > 0 && (
          <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span>Winner History ({winners.length})</span>
              <button type="button" onClick={() => setWinners([])} className="hover:underline cursor-pointer">Clear</button>
            </div>
            <div className="max-h-36 overflow-y-auto space-y-1 text-xs font-mono text-slate-700 dark:text-slate-200">
              {winners.map((w, i) => (
                <div key={i}>{i + 1}. {w}</div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="lg:col-span-8 flex flex-col items-center space-y-5">
        <div className="relative w-80 h-80 sm:w-96 sm:h-96 flex items-center justify-center">
          {/* Top Pointer */}
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[12px] border-r-[12px] border-t-[24px] border-l-transparent border-r-transparent border-t-slate-900 dark:border-t-white drop-shadow" />

          <svg
            viewBox="0 0 320 320"
            className="w-full h-full drop-shadow-md"
            style={{
              transform: `rotate(${rotationDeg}deg)`,
              transition: spinning ? 'transform 2.4s cubic-bezier(0.15, 0.85, 0.2, 1)' : 'none',
            }}
          >
            <circle cx="160" cy="160" r="154" fill="#0f172a" />
            {names.length === 0 ? (
              <circle cx="160" cy="160" r="150" fill="#cbd5e1" />
            ) : names.length === 1 ? (
              <>
                <circle cx="160" cy="160" r="150" fill={WHEEL_COLORS[0]} />
                <text x="160" y="95" textAnchor="middle" fill="#ffffff" fontSize="16" fontWeight="700">
                  {names[0].slice(0, 14)}
                </text>
              </>
            ) : (
              names.map((name, i) => {
                const n = names.length;
                const a0 = ((i * 360) / n - 90) * (Math.PI / 180);
                const a1 = (((i + 1) * 360) / n - 90) * (Math.PI / 180);
                const x0 = 160 + 150 * Math.cos(a0);
                const y0 = 160 + 150 * Math.sin(a0);
                const x1 = 160 + 150 * Math.cos(a1);
                const y1 = 160 + 150 * Math.sin(a1);
                const largeArc = 360 / n > 180 ? 1 : 0;
                const midAngleDeg = (i + 0.5) * (360 / n) - 90;
                return (
                  <g key={`${name}-${i}`}>
                    <path
                      d={`M160,160 L${x0},${y0} A150,150 0 ${largeArc},1 ${x1},${y1} Z`}
                      fill={WHEEL_COLORS[i % WHEEL_COLORS.length]}
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    <text
                      x="252"
                      y="165"
                      fill="#ffffff"
                      fontSize={n > 14 ? '10' : '12'}
                      fontWeight="700"
                      textAnchor="middle"
                      transform={`rotate(${midAngleDeg}, 160, 160)`}
                    >
                      {name.slice(0, 12)}
                    </text>
                  </g>
                );
              })
            )}
            <circle cx="160" cy="160" r="20" fill="#ffffff" stroke="#0f172a" strokeWidth="4" />
          </svg>
        </div>

        <button
          type="button"
          disabled={spinning || names.length === 0}
          onClick={spinWheel}
          className="px-8 py-3 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-sm font-bold hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
        >
          {spinning ? 'Spinning...' : bulkCount > 1 ? `Spin & Draw ${bulkCount} Winners` : 'Spin the Wheel'}
        </button>

        {latestBatch.length > 0 && !spinning && (
          <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-center space-y-1">
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
              Selected Winner{latestBatch.length > 1 ? 's' : ''}
            </div>
            <div className="text-2xl font-display font-extrabold text-slate-900 dark:text-white">
              {latestBatch.join(' · ')}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// TOOL 31: TRIVIA QUIZ MAKER (Create + Import/Export JSON + Play Quiz Mode)
// ============================================================================

interface QuizQuestion {
  id: string;
  type: 'multiple-choice' | 'true-false';
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const DEFAULT_QUIZ: QuizQuestion[] = [
  {
    id: 'q1',
    type: 'multiple-choice',
    prompt: 'Which planet in our Solar System has the most moons confirmed?',
    options: ['Jupiter', 'Saturn', 'Uranus', 'Neptune'],
    correctIndex: 1,
    explanation: 'Saturn holds the record with over 140 confirmed moons.',
  },
  {
    id: 'q2',
    type: 'true-false',
    prompt: 'True or False: Sound travels faster through steel than through air.',
    options: ['True', 'False'],
    correctIndex: 0,
    explanation: 'True! Sound travels around 17× faster in steel (~5,960 m/s) than in air (~343 m/s).',
  },
  {
    id: 'q3',
    type: 'multiple-choice',
    prompt: 'What does HTTP status code 404 indicate?',
    options: ['Unauthorized', 'Not Found', 'Server Timeout', 'Redirected'],
    correctIndex: 1,
    explanation: '404 Not Found means the server could not locate the requested resource.',
  },
];

export function TriviaQuizMakerTool() {
  const [tab, setTab] = useState<'play' | 'edit'>('play');
  const [questions, setQuestions] = useState<QuizQuestion[]>(DEFAULT_QUIZ);
  const [qIdx, setQIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  // Builder form state
  const [newType, setNewType] = useState<'multiple-choice' | 'true-false'>('multiple-choice');
  const [newPrompt, setNewPrompt] = useState('');
  const [newOpts, setNewOpts] = useState(['', '', '', '']);
  const [newCorrect, setNewCorrect] = useState(0);
  const [newExpl, setNewExpl] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const currentQ = questions[qIdx];

  const handleSelectOption = (idx: number) => {
    if (selectedOpt !== null || !currentQ) return;
    setSelectedOpt(idx);
    if (idx === currentQ.correctIndex) {
      setScore((s) => s + 1);
      playPuzzleTone('match', true);
    } else {
      playPuzzleTone('error', true);
    }
  };

  const nextQuestion = () => {
    if (qIdx + 1 >= questions.length) {
      setFinished(true);
      playPuzzleTone('win', true);
    } else {
      setQIdx((i) => i + 1);
      setSelectedOpt(null);
    }
  };

  const restartPlay = () => {
    setQIdx(0);
    setSelectedOpt(null);
    setScore(0);
    setFinished(false);
  };

  const addQuestion = () => {
    if (!newPrompt.trim()) return;
    const opts =
      newType === 'true-false'
        ? ['True', 'False']
        : newOpts.map((o, i) => o.trim() || `Option ${i + 1}`);
    const q: QuizQuestion = {
      id: `q-${Date.now()}`,
      type: newType,
      prompt: newPrompt.trim(),
      options: opts,
      correctIndex: Math.min(newCorrect, opts.length - 1),
      explanation: newExpl.trim() || `Correct answer: ${opts[Math.min(newCorrect, opts.length - 1)]}`,
    };
    setQuestions((prev) => [...prev, q]);
    setNewPrompt('');
    setNewOpts(['', '', '', '']);
    setNewCorrect(0);
    setNewExpl('');
  };

  const importJsonFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed) || parsed.length === 0) throw new Error('Expected non-empty array of questions.');
        const valid: QuizQuestion[] = parsed
          .filter((item) => item && typeof item.prompt === 'string' && Array.isArray(item.options))
          .map((item, idx) => ({
            id: String(item.id || `imp-${idx}`),
            type: item.options.length === 2 ? 'true-false' : 'multiple-choice',
            prompt: item.prompt,
            options: item.options.map(String),
            correctIndex: Number(item.correctIndex) || 0,
            explanation: String(item.explanation || ''),
          }));
        if (valid.length === 0) throw new Error('No valid questions found in JSON.');
        setQuestions(valid);
        setImportError(null);
        restartPlay();
      } catch (err) {
        setImportError(err instanceof Error ? err.message : 'Invalid quiz JSON file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              setTab('play');
              restartPlay();
            }}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              tab === 'play' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Play Quiz ({questions.length} Qs)
          </button>
          <button
            type="button"
            onClick={() => setTab('edit')}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              tab === 'edit' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Edit &amp; Add Questions
          </button>
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Import JSON
            <input type="file" accept=".json,application/json" className="hidden" onChange={(e) => importJsonFile(e.target.files?.[0])} />
          </label>
          <button
            type="button"
            onClick={() => exportJsonData('trivia-quiz.json', questions)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export JSON
          </button>
        </div>
      </div>

      {importError && <p className="text-xs text-rose-600 dark:text-rose-400">{importError}</p>}

      {tab === 'play' ? (
        questions.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">No questions yet. Switch to Edit to add one.</div>
        ) : finished ? (
          <div className="max-w-lg mx-auto p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center space-y-4">
            <div className="text-xs uppercase font-bold tracking-wider text-slate-500">Quiz Finished</div>
            <div className="font-mono text-4xl font-black text-blue-600 dark:text-blue-400 tabular-nums">
              {score} / {questions.length}
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Accuracy: {Math.round((score / questions.length) * 100)}%
            </p>
            <button
              type="button"
              onClick={restartPlay}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Play Again
            </button>
          </div>
        ) : (
          <div className="max-w-2xl mx-auto p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
            <div className="flex items-center justify-between text-xs font-mono text-slate-500">
              <span>Question {qIdx + 1} of {questions.length}</span>
              <span>Score: <strong>{score}</strong></span>
            </div>

            <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">{currentQ.prompt}</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {currentQ.options.map((opt, idx) => {
                const isPicked = selectedOpt === idx;
                const isCorrect = idx === currentQ.correctIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={selectedOpt !== null}
                    onClick={() => handleSelectOption(idx)}
                    className={`p-3.5 rounded-xl border-2 text-left text-sm font-semibold transition-colors cursor-pointer ${
                      selectedOpt !== null
                        ? isCorrect
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200'
                          : isPicked
                          ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200'
                          : 'border-slate-200 dark:border-slate-800 opacity-60'
                        : 'border-slate-200 dark:border-slate-700 hover:border-blue-500 text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {selectedOpt !== null && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs text-slate-600 dark:text-slate-300">{currentQ.explanation}</p>
                <button
                  type="button"
                  onClick={nextQuestion}
                  className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold shrink-0 cursor-pointer"
                >
                  {qIdx + 1 >= questions.length ? 'Finish Quiz' : 'Next Question →'}
                </button>
              </div>
            )}
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Add New Question</h3>
            <select
              value={newType}
              onChange={(e) => {
                setNewType(e.target.value as 'multiple-choice' | 'true-false');
                setNewCorrect(0);
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            >
              <option value="multiple-choice">Multiple Choice (4 Options)</option>
              <option value="true-false">True / False</option>
            </select>
            <input
              type="text"
              placeholder="Question prompt..."
              value={newPrompt}
              onChange={(e) => setNewPrompt(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
            {newType === 'multiple-choice' && (
              <div className="grid grid-cols-2 gap-2">
                {newOpts.map((val, i) => (
                  <input
                    key={i}
                    type="text"
                    placeholder={`Option ${i + 1}`}
                    value={val}
                    onChange={(e) => setNewOpts((prev) => prev.map((o, oi) => (oi === i ? e.target.value : o)))}
                    className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                ))}
              </div>
            )}
            <div className="space-y-1">
              <label className="block text-xs text-slate-500">Correct Answer</label>
              <select
                value={newCorrect}
                onChange={(e) => setNewCorrect(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                {(newType === 'true-false' ? ['True', 'False'] : newOpts.map((o, i) => o || `Option ${i + 1}`)).map(
                  (label, i) => (
                    <option key={i} value={i}>{label}</option>
                  )
                )}
              </select>
            </div>
            <input
              type="text"
              placeholder="Explanation (optional)"
              value={newExpl}
              onChange={(e) => setNewExpl(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
            <button
              type="button"
              onClick={addQuestion}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Question
            </button>
          </div>

          <div className="lg:col-span-7 space-y-2.5">
            {questions.map((q, idx) => (
              <div key={q.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {idx + 1}. {q.prompt}
                  </div>
                  <div className="text-xs text-emerald-700 dark:text-emerald-400">
                    Answer: {q.options[q.correctIndex]}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Delete question"
                  onClick={() => setQuestions((prev) => prev.filter((item) => item.id !== q.id))}
                  className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// TOOL 32: MATCHING PAIRS MEMORY GAME (Words, Numbers, Symbols, Custom Images)
// ============================================================================

interface MemoryCard {
  uid: number;
  pairKey: string;
  label: string;
  imageUrl?: string;
}

const DEFAULT_MEMORY_WORDS = ['PLANET', 'ORBIT', 'COMET', 'GALAXY', 'ROCKET', 'STAR', 'METEOR', 'MOON'];
const DEFAULT_MEMORY_SYMBOLS = ['★', '☀', '☾', '⚡', '❄', '♣', '♦', '♥', '♠', '✿', '♫', '⚓'];

export function MatchingPairsMemoryGameTool() {
  const [deckMode, setDeckMode] = useState<'words' | 'numbers' | 'symbols' | 'custom-images'>('words');
  const [pairCount, setPairCount] = useState<6 | 8 | 10>(8);
  const [customWords, setCustomWords] = useState(DEFAULT_MEMORY_WORDS.join(', '));
  const [customImages, setCustomImages] = useState<string[]>([]);
  const [cards, setCards] = useState<MemoryCard[]>([]);
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [matchedKeys, setMatchedKeys] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [running, setRunning] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const lockRef = useRef(false);

  const buildDeck = useCallback(() => {
    let items: Array<{ pairKey: string; label: string; imageUrl?: string }> = [];
    if (deckMode === 'numbers') {
      items = Array.from({ length: pairCount }, (_, i) => ({
        pairKey: `num-${i + 1}`,
        label: String(i + 1),
      }));
    } else if (deckMode === 'symbols') {
      items = DEFAULT_MEMORY_SYMBOLS.slice(0, pairCount).map((sym, i) => ({
        pairKey: `sym-${i}`,
        label: sym,
      }));
    } else if (deckMode === 'custom-images' && customImages.length >= 2) {
      const slice = customImages.slice(0, pairCount);
      items = slice.map((url, i) => ({ pairKey: `img-${i}`, label: `Photo ${i + 1}`, imageUrl: url }));
    } else {
      const words = customWords
        .split(/[\n,]+/)
        .map((w) => w.trim())
        .filter(Boolean);
      const pool = words.length >= pairCount ? words : [...words, ...DEFAULT_MEMORY_WORDS];
      items = Array.from(new Set(pool))
        .slice(0, pairCount)
        .map((w, i) => ({ pairKey: `word-${i}-${w}`, label: w }));
    }

    const doubled = shuffleSecure([...items, ...items]).map((it, idx) => ({
      uid: idx,
      pairKey: it.pairKey,
      label: it.label,
      imageUrl: it.imageUrl,
    }));

    setCards(doubled);
    setFlippedIndices([]);
    setMatchedKeys([]);
    setMoves(0);
    setElapsedSec(0);
    setRunning(false);
    lockRef.current = false;
  }, [customImages, customWords, deckMode, pairCount]);

  useEffect(() => {
    buildDeck();
  }, [buildDeck]);

  const totalPairs = cards.length / 2;
  const isCompleted = totalPairs > 0 && matchedKeys.length === totalPairs;

  useEffect(() => {
    if (!running || isCompleted) return;
    const timer = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [isCompleted, running]);

  const handleCardClick = (idx: number) => {
    if (lockRef.current || isCompleted) return;
    const card = cards[idx];
    if (!card || flippedIndices.includes(idx) || matchedKeys.includes(card.pairKey)) return;

    if (!running) setRunning(true);
    const nextFlipped = [...flippedIndices, idx];
    setFlippedIndices(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const [firstIdx, secondIdx] = nextFlipped;
      if (cards[firstIdx].pairKey === cards[secondIdx].pairKey) {
        const nextMatched = [...matchedKeys, cards[firstIdx].pairKey];
        setMatchedKeys(nextMatched);
        setFlippedIndices([]);
        playPuzzleTone(nextMatched.length === totalPairs ? 'win' : 'match', soundOn);
      } else {
        playPuzzleTone('move', soundOn);
        lockRef.current = true;
        setTimeout(() => {
          setFlippedIndices([]);
          lockRef.current = false;
        }, 680);
      }
    }
  };

  const handleImageUpload = (files: FileList | null) => {
    if (!files) return;
    const picked = Array.from(files).slice(0, 10);
    Promise.all(
      picked.map(
        (file) =>
          new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
            reader.readAsDataURL(file);
          })
      )
    ).then((urls) => {
      const clean = urls.filter(Boolean);
      if (clean.length >= 2) {
        setCustomImages(clean);
        setDeckMode('custom-images');
      }
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label htmlFor="mem-mode" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Card Mode</label>
          <select id="mem-mode" value={deckMode} onChange={(e) => setDeckMode(e.target.value as 'words' | 'numbers' | 'symbols' | 'custom-images')} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100">
            <option value="words">Word Pairs</option>
            <option value="numbers">Number Pairs</option>
            <option value="symbols">Symbol Pairs</option>
            <option value="custom-images">Custom Photos</option>
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="mem-pairs" className="block text-xs font-medium text-slate-600 dark:text-slate-400">Pairs</label>
          <select id="mem-pairs" value={pairCount} onChange={(e) => setPairCount(Number(e.target.value) as 6 | 8 | 10)} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100">
            <option value={6}>6 Pairs (12 Cards)</option>
            <option value={8}>8 Pairs (16 Cards)</option>
            <option value={10}>10 Pairs (20 Cards)</option>
          </select>
        </div>

        {deckMode === 'custom-images' && (
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Upload 2–10 Images
            <input type="file" multiple accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e.target.files)} />
          </label>
        )}

        <button
          type="button"
          onClick={buildDeck}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" /> Restart Deck
        </button>

        <button
          type="button"
          onClick={() => setSoundOn((s) => !s)}
          aria-label="Toggle Sound"
          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
        >
          {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>

        <div className="ml-auto flex items-center gap-3 font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
          <span>Moves: <strong>{moves}</strong></span>
          <span>Time: <strong>{elapsedSec}s</strong></span>
          <span>Matched: <strong>{matchedKeys.length}/{totalPairs}</strong></span>
        </div>
      </div>

      {deckMode === 'words' && (
        <input
          type="text"
          value={customWords}
          onChange={(e) => setCustomWords(e.target.value)}
          placeholder="Custom words (comma separated)"
          className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs text-slate-900 dark:text-slate-100"
        />
      )}

      {isCompleted && (
        <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-sm font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5" /> All {totalPairs} pairs matched in {moves} moves ({elapsedSec}s)!
        </div>
      )}

      <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-3 max-w-3xl mx-auto">
        {cards.map((card, idx) => {
          const isMatched = matchedKeys.includes(card.pairKey);
          const isRevealed = isMatched || flippedIndices.includes(idx);
          return (
            <button
              key={card.uid}
              type="button"
              onClick={() => handleCardClick(idx)}
              aria-label={`Memory card ${idx + 1}`}
              className={`aspect-[4/3] rounded-xl border-2 p-2 flex items-center justify-center font-bold transition-all duration-200 cursor-pointer select-none ${
                isMatched
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                  : isRevealed
                  ? 'border-blue-500 bg-white dark:bg-slate-900 text-slate-900 dark:text-white'
                  : 'border-slate-700 bg-slate-800 dark:bg-slate-800 text-slate-400 hover:border-blue-400'
              }`}
            >
              {isRevealed ? (
                card.imageUrl ? (
                  <img src={card.imageUrl} alt={card.label} className="w-full h-full object-cover rounded-lg" />
                ) : (
                  <span className={deckMode === 'symbols' || deckMode === 'numbers' ? 'text-2xl' : 'text-sm font-mono break-all'}>
                    {card.label}
                  </span>
                )
              ) : (
                <span className="text-xl font-mono text-slate-400">?</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
