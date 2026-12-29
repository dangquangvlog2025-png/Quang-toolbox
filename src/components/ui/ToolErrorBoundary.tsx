import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';
import { Link } from 'react-router-dom';

interface ToolErrorBoundaryProps {
  toolName?: string;
  resetKey?: string;
  children: ReactNode;
}

interface ToolErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ToolErrorBoundary extends Component<ToolErrorBoundaryProps, ToolErrorBoundaryState> {
  state: ToolErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ToolErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred while running this tool.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ToolErrorBoundary caught error:', error, info);
  }

  componentDidUpdate(prevProps: ToolErrorBoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="py-12 px-6 text-center space-y-4 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/25">
          <div className="w-12 h-12 rounded-xl bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {this.props.toolName ? `${this.props.toolName} encountered an issue` : 'Tool encountered an issue'}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {this.state.message}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Retry Tool
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              <Home className="w-4 h-4" /> Home
            </Link>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
