"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { RotateCcw, X } from "lucide-react";

export interface AdminToastState {
  id: number;
  text: string;
  type?: "ok" | "error";
  undoLabel?: string;
  onUndo?: () => void;
}

interface ToastProps {
  toast: AdminToastState | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.id}
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 14, scale: 0.96 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#1F1A14] text-[#FAF7F0] border border-[#3B3328] rounded-full shadow-2xl px-4 py-2.5 flex items-center gap-3 text-xs font-medium max-w-[92vw]"
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              toast.type === "error" ? "bg-red-400" : "bg-[#C5A059]"
            }`}
          />
          <span className="truncate">{toast.text}</span>
          {toast.onUndo && (
            <button
              type="button"
              onClick={() => {
                toast.onUndo?.();
                onDismiss();
              }}
              className="px-2.5 py-1 rounded-full bg-white/12 hover:bg-white/20 text-[#FAF7F0] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{toast.undoLabel || "Undo"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="text-white/60 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
