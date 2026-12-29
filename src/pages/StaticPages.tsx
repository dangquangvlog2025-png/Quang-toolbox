import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Breadcrumb } from '../components/ui/Breadcrumb';
import { TOOLS } from '../data/tools';
import { CATEGORIES } from '../data/categories';
import { updatePageMeta } from '../utils/seo';

export function AboutPage() {
  useEffect(() => {
    updatePageMeta('About Us – QUANG TOOLBOX', `Learn about QUANG TOOLBOX, a free browser-first collection of ${TOOLS.length} everyday online utilities across ${CATEGORIES.length} categories.`);
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'About Us' }]} />
      <article className="space-y-5 text-slate-600 dark:text-slate-300 leading-relaxed">
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
          About QUANG TOOLBOX
        </h1>
        <p>
          QUANG TOOLBOX brings together {TOOLS.length} practical online utilities organized into {CATEGORIES.length} focused categories—from password generation, hashing, and JSON formatting to Amazon KDP publishing helpers, printable puzzles, PDF processing, barcodes, color tools, and unit converters.
        </p>
        <p>
          Every tool is designed to open fast without sign-ups, software installs, or unnecessary clutter. Where technically possible, processing executes strictly inside your web browser so files, passwords, and text stay on your own device.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4">
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="font-mono text-3xl font-bold text-slate-900 dark:text-white tabular-nums">{TOOLS.length}</div>
            <div className="text-sm text-slate-500 dark:text-slate-400 mt-1">Free online tools</div>
          </div>
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="font-mono text-3xl font-bold text-slate-900 dark:text-white tabular-nums">{CATEGORIES.length}</div>
            <div className="text-sm text-slate-500 dark:text-slate-400 mt-1">Curated categories</div>
          </div>
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="font-mono text-3xl font-bold text-slate-900 dark:text-white tabular-nums">0</div>
            <div className="text-sm text-slate-500 dark:text-slate-400 mt-1">Accounts required</div>
          </div>
        </div>
      </article>
    </div>
  );
}

export function PrivacyPage() {
  useEffect(() => {
    updatePageMeta('Privacy Policy – QUANG TOOLBOX', 'Read how QUANG TOOLBOX handles client-side data, local storage, and third-party lookup calls.');
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Privacy Policy' }]} />
      <article className="space-y-4 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">Privacy Policy</h1>
        <p>
          <strong>Client-Side Processing:</strong> Tools such as Password Generator, Password Strength Checker, MD5/SHA-1 Generators, Base64 tools, JSON Formatter, Image Pixelator, Dot-to-Dot, Mandala Creator, Sudoku/Puzzle Generators, and PDF tools run locally inside your browser. Your files and sensitive inputs are never uploaded to QUANG TOOLBOX servers.
        </p>
        <p>
          <strong>Local Storage:</strong> Theme preference, bookmarked favorite tools, recently used tool history, color palettes, and random picker histories are saved exclusively in your browser&apos;s <code className="font-mono text-xs">localStorage</code> and can be cleared at any time.
        </p>
        <p>
          <strong>External APIs:</strong> Two tools query public third-party APIs directly from your browser when requested: NPM Package Review (<code className="font-mono text-xs">registry.npmjs.org</code> / <code className="font-mono text-xs">api.npmjs.org</code>) and What Is My IP Address (<code className="font-mono text-xs">ipify.org</code> / <code className="font-mono text-xs">ipapi.co</code>).
        </p>
      </article>
    </div>
  );
}

export function TermsPage() {
  useEffect(() => {
    updatePageMeta('Terms of Use – QUANG TOOLBOX', 'Terms of use for accessing and using free online utilities on QUANG TOOLBOX.');
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Terms of Use' }]} />
      <article className="space-y-4 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">Terms of Use</h1>
        <p>
          QUANG TOOLBOX is provided &ldquo;as is&rdquo; without warranties of any kind. You are free to use the utilities and export generated assets (such as mandalas, puzzles, QR codes, and barcodes) for personal or commercial projects.
        </p>
        <p>
          <strong>Financial &amp; Royalty Estimates:</strong> The Compound Interest Calculator and Amazon KDP Royalty Calculator produce mathematical estimates based on user-supplied inputs. Random Stock, Monkey Stock, and Random Crypto Pickers perform random selection only and do not represent financial advice.
        </p>
        <p>
          <strong>Security Utilities:</strong> While Password Generator uses cryptographically secure randomness, SHA-1 and MD5 are legacy hash functions unsuitable for modern password storage. Always verify critical outputs independently.
        </p>
      </article>
    </div>
  );
}

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    updatePageMeta('Contact – QUANG TOOLBOX', 'Send feedback, bug reports, or new tool suggestions to QUANG TOOLBOX.');
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitted(true);
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Contact' }]} />
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">Contact Us</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Have a tool suggestion or spotted a bug? Share a message below.
        </p>
      </div>

      {submitted ? (
        <div className="p-6 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 space-y-3">
          <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-semibold">
            <CheckCircle2 className="w-5 h-5" /> Message noted locally
          </div>
          <p className="text-sm text-emerald-800/90 dark:text-emerald-200">
            Thank you, {name}. Because QUANG TOOLBOX runs without a backend mail server, no message was transmitted over the network.
          </p>
          <button
            type="button"
            onClick={() => {
              setSubmitted(false);
              setName('');
              setEmail('');
              setMessage('');
            }}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white cursor-pointer"
          >
            Reset Form
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="space-y-1.5">
            <label htmlFor="c-name" className="block text-sm font-medium text-slate-700 dark:text-slate-300">Name</label>
            <input id="c-name" required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="c-email" className="block text-sm font-medium text-slate-700 dark:text-slate-300">Email</label>
            <input id="c-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="c-msg" className="block text-sm font-medium text-slate-700 dark:text-slate-300">Message</label>
            <textarea id="c-msg" required rows={5} value={message} onChange={(e) => setMessage(e.target.value)} className="w-full p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
          </div>
          <button type="submit" className="px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer">
            Submit Message
          </button>
        </form>
      )}
    </div>
  );
}
