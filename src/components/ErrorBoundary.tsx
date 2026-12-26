import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Something went wrong.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App error boundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F6F8FC] dark:bg-[#111424] p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-2xl overflow-hidden">
            <div className="bg-[#FFF1F1] dark:bg-red-950/40 px-5 py-3">
              <h1 className="text-sm font-bold text-[#7F1D1D] dark:text-[#F9A2A2]">
                Unable to load this screen
              </h1>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] break-words">
                {this.state.message}
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1B1F3B] text-white hover:bg-[#2E3663]"
              >
                Reload page
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
