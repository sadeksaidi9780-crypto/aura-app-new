import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface TabErrorBoundaryProps {
  children: React.ReactNode;
  tabKey: string;
  selectedLanguage?: string;
}

interface TabErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class TabErrorBoundary extends React.Component<
  TabErrorBoundaryProps,
  TabErrorBoundaryState
> {
  constructor(props: TabErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: Error): TabErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || "Unexpected tab rendering error",
    };
  }

  override componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error(`Error in tab [${this.props.tabKey}]:`, error, errorInfo);
  }

  override componentDidUpdate(prevProps: TabErrorBoundaryProps) {
    if (prevProps.tabKey !== this.props.tabKey && this.state.hasError) {
      this.setState({ hasError: false, errorMessage: "" });
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: "" });
  };

  override render() {
    if (this.state.hasError) {
      const isArabic = !this.props.selectedLanguage || this.props.selectedLanguage.startsWith("ar");
      return (
        <div className="aura-card rounded-3xl p-6 sm:p-8 text-center space-y-4 max-w-lg mx-auto my-8 border border-red-500/20">
          <div className="w-12 h-12 rounded-2xl bg-red-500/10 text-red-400 mx-auto flex items-center justify-center">
            <AlertTriangle className="w-6 h-6 stroke-[2]" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-bold text-[var(--aura-text)]">
              {isArabic ? "تعذر تحميل هذا القسم" : "Unable to load this section"}
            </h3>
            <p className="text-xs sm:text-sm text-[var(--aura-text-muted)] leading-relaxed">
              {isArabic
                ? "حدث خطأ غير متوقع أثناء عرض هذا القسم. يمكنك المحاولة مرة أخرى."
                : "An unexpected error occurred while rendering this section. You can try again."}
            </p>
          </div>
          <button
            type="button"
            onClick={this.handleRetry}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl aura-btn-primary text-xs sm:text-sm font-semibold hover:opacity-90 transition-opacity"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{isArabic ? "إعادة المحاولة" : "Try again"}</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
