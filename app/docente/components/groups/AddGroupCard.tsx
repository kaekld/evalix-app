"use client";

import { Plus } from "lucide-react";

interface AddGroupCardProps {
  onClick: () => void;
}

export default function AddGroupCard({ onClick }: AddGroupCardProps) {
  return (
    <button
      onClick={onClick}
      className="bg-gray-50 border-2 border-dashed border-gray-300 rounded-xl p-6 text-center hover:border-slate-400 hover:bg-white transition-colors flex flex-col items-center justify-between min-h-[10rem]"
    >
      <div className="flex flex-col items-center flex-1">
        <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mb-4">
          <Plus className="h-7 w-7 text-gray-400" />
        </div>
        <h3 className="font-semibold text-base text-slate-900 mb-1">Nuevo grupo</h3>
        <p className="text-xs text-gray-500">Añade una nueva categoría y grupo</p>
      </div>
    </button>
  );
}
