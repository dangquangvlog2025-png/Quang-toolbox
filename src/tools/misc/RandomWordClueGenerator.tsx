import { useState } from 'react';
import { Eye, EyeOff, RefreshCw } from 'lucide-react';
import { cryptoRandomInt } from '../../utils/browser';

interface ClueItem {
  word: string;
  clue: string;
  topic: 'Technology' | 'Nature' | 'Food' | 'Travel' | 'Science';
  difficulty: 'Easy' | 'Medium' | 'Hard';
}

const BANK: ClueItem[] = [
  { word: 'KEYBOARD', clue: 'Input device filled with keys for typing letters and shortcuts.', topic: 'Technology', difficulty: 'Easy' },
  { word: 'ALGORITHM', clue: 'A step-by-step set of rules a computer follows to solve a problem.', topic: 'Technology', difficulty: 'Medium' },
  { word: 'ENCRYPTION', clue: 'Converting readable data into secret code to protect privacy.', topic: 'Technology', difficulty: 'Hard' },
  { word: 'DATABASE', clue: 'Structured digital warehouse where applications store and query records.', topic: 'Technology', difficulty: 'Easy' },
  { word: 'VOLCANO', clue: 'Mountain with a crater that can erupt with lava, ash, and gas.', topic: 'Nature', difficulty: 'Easy' },
  { word: 'PHOTOSYNTHESIS', clue: 'Process plants use to turn sunlight, water, and CO₂ into glucose.', topic: 'Nature', difficulty: 'Hard' },
  { word: 'GLACIER', clue: 'Slow-moving river of dense ice found in polar regions and high peaks.', topic: 'Nature', difficulty: 'Medium' },
  { word: 'RAINFOREST', clue: 'Lush tropical woodland receiving heavy rainfall all year round.', topic: 'Nature', difficulty: 'Easy' },
  { word: 'PHO', clue: 'Famous Vietnamese noodle soup made with aromatic broth and fresh herbs.', topic: 'Food', difficulty: 'Easy' },
  { word: 'SAFFRON', clue: 'Golden spice harvested from crocus flowers, prized for aroma and color.', topic: 'Food', difficulty: 'Hard' },
  { word: 'CROISSANT', clue: 'Flaky, crescent-shaped French pastry crafted with laminated butter.', topic: 'Food', difficulty: 'Medium' },
  { word: 'AVOCADO', clue: 'Creamy green fruit with a large seed, often mashed on toast.', topic: 'Food', difficulty: 'Easy' },
  { word: 'PASSPORT', clue: 'Official booklet required when crossing international borders.', topic: 'Travel', difficulty: 'Easy' },
  { word: 'COMPASS', clue: 'Navigation instrument whose needle points toward magnetic north.', topic: 'Travel', difficulty: 'Medium' },
  { word: 'ARCHIPELAGO', clue: 'A chain or cluster of many islands scattered across a sea.', topic: 'Travel', difficulty: 'Hard' },
  { word: 'ITINERARY', clue: 'Detailed schedule of routes, stays, and stops planned for a trip.', topic: 'Travel', difficulty: 'Medium' },
  { word: 'GRAVITY', clue: 'Fundamental force that keeps planets in orbit and feet on the ground.', topic: 'Science', difficulty: 'Easy' },
  { word: 'TELESCOPE', clue: 'Optical tool used to inspect distant stars, moons, and galaxies.', topic: 'Science', difficulty: 'Medium' },
  { word: 'QUANTUM', clue: 'The smallest discrete unit of a physical quantity in modern physics.', topic: 'Science', difficulty: 'Hard' },
  { word: 'OXYGEN', clue: 'Essential gas making up about 21% of Earth’s atmosphere.', topic: 'Science', difficulty: 'Easy' },
];

export default function RandomWordClueGenerator() {
  const [topic, setTopic] = useState<'All' | ClueItem['topic']>('All');
  const [difficulty, setDifficulty] = useState<'All' | ClueItem['difficulty']>('All');
  const [current, setCurrent] = useState<ClueItem>(BANK[0]);
  const [revealed, setRevealed] = useState(false);

  const filtered = BANK.filter(
    (item) => (topic === 'All' || item.topic === topic) && (difficulty === 'All' || item.difficulty === difficulty)
  );

  const drawNext = () => {
    const pool = filtered.length > 0 ? filtered : BANK;
    let next = pool[cryptoRandomInt(pool.length)];
    if (pool.length > 1 && next.word === current.word) {
      next = pool[(pool.indexOf(next) + 1) % pool.length];
    }
    setCurrent(next);
    setRevealed(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5 w-44">
          <label htmlFor="wc-topic" className="block text-sm font-medium text-slate-700 dark:text-slate-300">Topic</label>
          <select id="wc-topic" value={topic} onChange={(e) => setTopic(e.target.value as 'All' | ClueItem['topic'])} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm">
            <option value="All">All Topics</option>
            <option value="Technology">Technology</option>
            <option value="Nature">Nature</option>
            <option value="Food">Food</option>
            <option value="Travel">Travel</option>
            <option value="Science">Science</option>
          </select>
        </div>

        <div className="space-y-1.5 w-44">
          <label htmlFor="wc-diff" className="block text-sm font-medium text-slate-700 dark:text-slate-300">Difficulty</label>
          <select id="wc-diff" value={difficulty} onChange={(e) => setDifficulty(e.target.value as 'All' | ClueItem['difficulty'])} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm">
            <option value="All">All Levels</option>
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>
        </div>

        <button
          type="button"
          onClick={drawNext}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" /> New Word &amp; Clue
        </button>
      </div>

      <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-5 text-center">
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {current.topic} · {current.difficulty} · {current.word.length} letters
        </div>

        <p className="text-lg sm:text-xl font-medium text-slate-800 dark:text-slate-200 max-w-2xl mx-auto leading-relaxed">
          &ldquo;{current.clue}&rdquo;
        </p>

        <div className="py-4">
          {revealed ? (
            <div className="font-mono text-3xl sm:text-4xl font-bold tracking-[0.2em] text-slate-900 dark:text-white">
              {current.word}
            </div>
          ) : (
            <div className="flex justify-center flex-wrap gap-2">
              {current.word.split('').map((_, idx) => (
                <span
                  key={idx}
                  className="w-8 h-10 rounded-md border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 inline-flex items-center justify-center font-mono text-slate-400"
                >
                  _
                </span>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setRevealed((r) => !r)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
        >
          {revealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          {revealed ? 'Hide Word' : 'Reveal Answer'}
        </button>
      </div>
    </div>
  );
}
