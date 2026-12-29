import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-8">
          <div className="space-y-2 max-w-md">
            <Link
              to="/"
              className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white"
            >
              QUANG TOOLBOX
            </Link>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Fast, free, browser-based online utilities designed for everyday security, writing, development, publishing, and conversions.
            </p>
          </div>

          <nav className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-medium text-slate-600 dark:text-slate-400">
            <Link to="/about" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap">
              About Us
            </Link>
            <Link to="/all-tools" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap">
              All Tools
            </Link>
            <Link to="/privacy" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap">
              Terms of Use
            </Link>
            <Link to="/contact" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap">
              Contact
            </Link>
          </nav>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <p>Copyright © 2026 QUANG TOOLBOX. All rights reserved.</p>
          <p>Client-side privacy · No account required</p>
        </div>
      </div>
    </footer>
  );
}
