"use client";

import { useState, useEffect, useRef } from "react";
import { Bell, Check, X, Loader2 } from "lucide-react";
import { Dropdown, DropdownTrigger, DropdownMenu, DropdownItem, DropdownSeparator } from "./Dropdown";
import { Button } from "./Button";

interface Notificacion {
  id: string;
  tipo: string;
  titulo: string;
  mensaje: string;
  data: Record<string, unknown>;
  leida: boolean;
  creado_en: string;
}

const TIPO_ICONS: Record<string, React.ReactNode> = {
  calificacion_publicada: <Check className="h-4 w-4 text-green-500" />,
  solicitud_revision: <Bell className="h-4 w-4 text-blue-500" />,
  incidencia: <X className="h-4 w-4 text-red-500" />,
  examen_reabierto: <Check className="h-4 w-4 text-green-500" />,
  examen_cancelado: <X className="h-4 w-4 text-red-500" />,
};

const TIPO_LABELS: Record<string, string> = {
  calificacion_publicada: "Calificación publicada",
  solicitud_revision: "Solicitud de revisión",
  incidencia: "Incidencia en examen",
  examen_reabierto: "Examen reabierto",
  examen_cancelado: "Examen cancelado",
};

export function NotificationBell() {
  const [notificaciones, setNotificaciones] = useState<Notificacion[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const fetchNotificaciones = async () => {
    try {
      const res = await fetch("/api/notificaciones?limit=10");
      if (res.ok) {
        const data = await res.json();
        setNotificaciones(data.notificaciones || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotificaciones();
    // Poll every 30 seconds
    const interval = setInterval(fetchNotificaciones, 30000);
    return () => clearInterval(interval);
  }, []);

  const noLeidasCount = notificaciones.filter(n => !n.leida).length;

  const handleMarkRead = async (id: string) => {
    try {
      await fetch(`/api/notificaciones/${id}/leer`, { method: "PATCH" });
      setNotificaciones(prev => prev.map(n => n.id === id ? { ...n, leida: true } : n));
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAllRead(true);
    try {
      const unreadIds = notificaciones.filter(n => !n.leida).map(n => n.id);
      await Promise.all(unreadIds.map(id => fetch(`/api/notificaciones/${id}/leer`, { method: "PATCH" })));
      setNotificaciones(prev => prev.map(n => ({ ...n, leida: true })));
    } catch (err) {
      console.error(err);
    } finally {
      setMarkingAllRead(false);
    }
  };

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Ahora";
    if (diffMins < 60) return `hace ${diffMins}m`;
    if (diffHours < 24) return `hace ${diffHours}h`;
    return `hace ${diffDays}d`;
  };

  if (!notificaciones.length && !loading) {
    return (
      <Dropdown
        open={open}
        onOpenChange={setOpen}
        trigger={
          <DropdownTrigger
            className="relative p-2 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-background)] rounded-lg transition-colors"
            aria-label="Notificaciones"
          >
            <Bell className="h-5 w-5" />
          </DropdownTrigger>
        }
        items={
          <DropdownMenu>
            <div className="px-4 py-3 border-b border-[var(--color-border)]">
              <p className="font-medium text-[var(--color-text-primary)]">Notificaciones</p>
              <p className="text-xs text-[var(--color-text-secondary)]">No hay notificaciones nuevas</p>
            </div>
          </DropdownMenu>
        }
        align="right"
        width={360}
      />
    );
  }

  return (
    <Dropdown
      open={open}
      onOpenChange={setOpen}
      trigger={
        <DropdownTrigger
          className="relative p-2 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-background)] rounded-lg transition-colors"
          aria-label={`Notificaciones${noLeidasCount > 0 ? ` (${noLeidasCount} sin leer)` : ""}`}
        >
          <Bell className="h-5 w-5" />
          {noLeidasCount > 0 && (
            <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-red-500 text-white text-xs font-medium flex items-center justify-center">
              {noLeidasCount > 9 ? "9+" : noLeidasCount}
            </span>
          )}
        </DropdownTrigger>
      }
      items={
        <DropdownMenu className="max-h-[400px] overflow-y-auto">
          <div className="px-4 py-3 border-b border-[var(--color-border)] flex items-center justify-between">
            <p className="font-medium text-[var(--color-text-primary)]">Notificaciones</p>
            {noLeidasCount > 0 && !loading && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleMarkAllRead}
                disabled={markingAllRead}
                className="text-xs"
              >
                {markingAllRead ? <Loader2 className="h-3 w-3 animate-spin" /> : "Marcar todas como leídas"}
              </Button>
            )}
          </div>
          {loading ? (
            <div className="px-4 py-6 text-center text-[var(--color-text-secondary)]">
              <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
              Cargando...
            </div>
          ) : notificaciones.length === 0 ? (
            <div className="px-4 py-6 text-center text-[var(--color-text-secondary)]">
              No hay notificaciones
            </div>
          ) : (
            <>
              {notificaciones.map((notif) => (
                <DropdownItem
                  key={notif.id}
                  onClick={() => !notif.leida && handleMarkRead(notif.id)}
                  className={`flex items-start gap-3 p-3 transition-colors ${
                    !notif.leida ? "bg-blue-50" : "hover:bg-[var(--color-background)]"
                  }`}
                  danger={notif.tipo === "incidencia" || notif.tipo === "examen_cancelado"}
                >
                  <div className="flex-shrink-0 mt-0.5">
                    {TIPO_ICONS[notif.tipo] || <Bell className="h-4 w-4 text-gray-400" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`font-medium text-sm ${!notif.leida ? "text-[var(--color-text-primary)]" : "text-[var(--color-text-secondary)]"}`}>
                      {notif.titulo}
                    </p>
                    <p className="text-xs text-[var(--color-text-secondary)] mt-0.5 line-clamp-2">
                      {notif.mensaje}
                    </p>
                    <p className="text-xs text-[var(--color-text-tertiary)] mt-1">
                      {formatTime(notif.creado_en)}
                    </p>
                  </div>
                  {!notif.leida && (
                    <div className="h-2 w-2 rounded-full bg-blue-500 flex-shrink-0 mt-1.5" />
                  )}
                </DropdownItem>
              ))}
            </>
          )}
        </DropdownMenu>
      }
      align="right"
      width={380}
    />
  );
}
