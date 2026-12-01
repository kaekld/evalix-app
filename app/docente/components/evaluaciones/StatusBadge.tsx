"use client";

import { Evaluacion } from "./types";
import { ChevronDown } from "lucide-react";

interface StatusBadgeProps {
  status: Evaluacion["status"];
  size?: "sm" | "md" | "lg";
  onClick?: () => void;
}

export default function StatusBadge({ status, size = "md", onClick }: StatusBadgeProps) {
  const styles = {
    pendiente: {
      bg: "bg-amber-100",
      text: "text-amber-800",
      label: "Pendiente",
    },
    publicada: {
      bg: "bg-[#e0f2fe]",
      text: "text-[#0369a1]",
      label: "Publicada",
    },
    finalizada: {
      bg: "bg-[#e5f2e8]",
      text: "text-[#336647]",
      label: "Finalizada",
    },
  };

  const sizeClasses = {
    sm: "px-3 h-9 text-sm gap-1.5",
    md: "px-4 h-11 text-base gap-2",
    lg: "px-6 h-12 text-lg gap-2",
  };

  const iconSize = {
    sm: "h-3 w-3",
    md: "h-4 w-4",
    lg: "h-5 w-5",
  };

  const s = styles[status];
  const isInteractive = !!onClick;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`inline-flex items-center justify-center font-semibold rounded-lg transition-colors border-0 ${s.bg} ${s.text} ${sizeClasses[size]} 
        ${isInteractive 
          ? "cursor-pointer hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed" 
          : ""}`}
    >
      {s.label}
      {isInteractive && <ChevronDown className={iconSize[size]} aria-hidden="true" />}
    </button>
  );
}