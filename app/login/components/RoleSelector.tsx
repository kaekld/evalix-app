"use client";

export type Role = "alumno" | "docente";

type RoleSelectorProps = {
  role: Role;
  onChange: (role: Role) => void;
};

const roles: { value: Role; label: string }[] = [
  { value: "alumno", label: "Alumno" },
  { value: "docente", label: "Docente" },
];

export default function RoleSelector({ role, onChange }: RoleSelectorProps) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-gray-100 p-1">
        {roles.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => onChange(item.value)}
            aria-pressed={role === item.value}
            className={`h-10 rounded-lg text-base font-medium cursor-pointer transition ${role === item.value
              ? "bg-white text-slate-900 border border-gray-200 shadow-sm"
              : "text-gray-500 hover:text-gray-700"
              }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
