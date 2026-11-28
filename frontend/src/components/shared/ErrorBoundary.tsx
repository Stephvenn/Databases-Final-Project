import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || "Something interrupted the judging workspace.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Judging UI error boundary:", error, info);
  }

  handleRecover = () => {
    try {
      localStorage.removeItem("hw_judging_mockup_v1");
    } catch {
      // ignore storage issues
    }
    this.setState({ hasError: false, message: "" });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F3F5F8] px-6 py-12 text-[#161924]">
          <div className="max-w-md rounded-[16px] border border-[#161924]/[0.09] bg-[#FCFDFE] p-8 shadow-dashboard-card">
            <p className="m-0 text-xs font-medium text-[#6D7487]">
              Recovery view
            </p>
            <h1 className="m-0 mt-2 font-display text-2xl font-medium tracking-[-0.02em] text-[#161924]">
              The workspace paused unexpectedly.
            </h1>
            <p className="m-0 mt-2.5 text-sm leading-relaxed text-[#464C5E]">
              {this.state.message}
            </p>
            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: "" })}
                className="btn-primary"
              >
                Try again
              </button>
              <button
                type="button"
                onClick={this.handleRecover}
                className="btn-outline"
              >
                Reset local state
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
