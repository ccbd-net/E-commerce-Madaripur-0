import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected error occurred.' };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#EFF0F5] p-4">
          <div className="max-w-md w-full bg-white rounded-xl border border-slate-200 p-6 text-center shadow-sm">
            <AlertTriangle className="h-10 w-10 text-[#F85606] mx-auto mb-3" />
            <h2 className="text-lg font-bold text-[#0F172A]">কিছু একটা সমস্যা হয়েছে</h2>
            <p className="text-sm text-slate-600 mt-1 break-words">
              {this.state.message.slice(0, 220)}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 inline-flex items-center gap-2 bg-[#F85606] text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-[#D04100] transition-colors"
            >
              <RefreshCw className="h-4 w-4" />
              আবার লোড করুন
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
