"use client";

import { useState } from "react";
import { Modal, Input, Button } from "@/components/ui";

interface UnirseGrupoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onJoined: () => void;
}

export default function UnirseGrupoModal({ isOpen, onClose, onJoined }: UnirseGrupoModalProps) {
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleClose = () => {
    if (isLoading) return;
    setCodigo("");
    setError("");
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const codigoLimpio = codigo.trim().toUpperCase();
    if (!codigoLimpio) {
      setError("Ingresa el código del grupo");
      return;
    }

    setError("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/alumno/grupos/unirse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codigo: codigoLimpio }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "No fue posible unirse al grupo");
        return;
      }

      setCodigo("");
      setError("");
      onJoined();
    } catch {
      setError("Error de conexión. Intenta de nuevo.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      size="sm"
      title="Unirse a grupo"
      description="Ingresa el código proporcionado por tu docente"
    >
      <form onSubmit={handleSubmit}>
        <div className="px-6 pb-6 space-y-4">
          <Input
            label="Código del grupo"
            placeholder="Ej. MAT-101"
            value={codigo}
            onChange={(e) => {
              setCodigo(e.target.value.toUpperCase());
              if (error) setError("");
            }}
            error={error || undefined}
            hint="El grupo debe tener habilitada la autoinscripción por el docente."
            autoFocus
            disabled={isLoading}
          />
        </div>

        <div className="px-6 py-4 border-t border-[var(--color-border)] bg-[var(--color-background)] flex items-center justify-end gap-3 rounded-b-xl">
          <Button type="button" variant="ghost" onClick={handleClose} disabled={isLoading}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isLoading || !codigo.trim()}>
            {isLoading ? "Uniéndose..." : "Unirse"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
