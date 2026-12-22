import React from "react";

interface TypingIndicatorProps {
  label?: string;
}

export const TypingIndicator: React.FC<TypingIndicatorProps> = ({ label }) => {
  return (
    <div
      className="inline-flex items-center gap-2.5 text-sm aura-text"
      role="status"
      aria-live="polite"
      aria-label={label || "Typing"}
    >
      <span className="inline-flex items-center gap-1.5" aria-hidden="true">
        <span
          className="w-2.5 h-2.5 rounded-full animate-aura-typing-dot"
          style={{ animationDelay: "0ms", backgroundColor: "var(--aura-accent)" }}
        />
        <span
          className="w-2.5 h-2.5 rounded-full animate-aura-typing-dot"
          style={{ animationDelay: "180ms", backgroundColor: "var(--aura-accent-2, var(--aura-accent))" }}
        />
        <span
          className="w-2.5 h-2.5 rounded-full animate-aura-typing-dot"
          style={{ animationDelay: "360ms", backgroundColor: "var(--aura-accent)" }}
        />
      </span>
      {label && <span className="aura-text-muted font-medium">{label}</span>}
    </div>
  );
};
