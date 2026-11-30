"use client";

import { CheckCircle, Clock, Calendar } from "lucide-react";
import { Modal, ModalFooter } from "@/components/ui";
import { Button } from "@/components/ui";

interface ExamAlreadyAnsweredModalProps {
  isOpen: boolean;
  onClose: () => void;
  exam: {
    id: string;
    titulo: string;
    fecha_inicio: string;
    fecha_fin: string;
    tiempo_examen: number;
    calificacion?: number;
  };
}

function formatDateTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ExamAlreadyAnsweredModal({
  isOpen,
  onClose,
  exam,
}: ExamAlreadyAnsweredModalProps) {
  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      title="Evaluación ya contestada"
      description={exam.titulo}
    >
      <div className="px-6 pb-6 space-y-5">
        <div className="flex items-center gap-3 p-4 bg-[var(--color-success-bg)] border border-[var(--color-success)] rounded-lg">
          <CheckCircle className="h-8 w-8 text-[var(--color-success)] flex-shrink-0" />
          <div>
            <p className="font-semibold text-[var(--color-success)]">Ya has completado esta evaluación</p>
            <p className="text-sm text-[var(--color-text-secondary)] mt-1">
              No puedes volver a contestarla. Consulta tu calificación en la sección de evaluaciones realizadas.
            </p>
          </div>
        </div>

        <div className="bg-[var(--color-background)] rounded-lg p-4 space-y-3 border border-[#dedee8]">
          <h4 className="font-semibold text-sm text-[#232334]">Detalles de la evaluación</h4>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-[#747487]">Inicio</p>
              <p className="font-medium text-[#232334]">{formatDateTime(exam.fecha_inicio)}</p>
            </div>
            <div>
              <p className="text-[#747487]">Fin</p>
              <p className="font-medium text-[#232334]">{formatDateTime(exam.fecha_fin)}</p>
            </div>
            <div>
              <p className="text-[#747487]">Duración</p>
              <p className="font-medium text-[#232334]">{exam.tiempo_examen} minutos</p>
            </div>
            {exam.calificacion !== undefined && (
              <div>
                <p className="text-[#747487]">Calificación</p>
                <p className="font-medium text-[#232334] text-2xl text-[var(--color-primary)]">
                  {exam.calificacion}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="text-center text-sm text-[var(--color-text-secondary)]">
          <p>Esta evaluación ya ha sido completada.</p>
          <p className="mt-1">Si necesitas revisar tus respuestas, ve a la pestaña "Evaluaciones realizadas".</p>
        </div>
      </div>
      <ModalFooter>
        <Button variant="ghost" onClick={onClose}>
          Entendido
        </Button>
        <Button onClick={onClose} className="w-full sm:w-auto">
          Cerrar
        </Button>
      </ModalFooter>
    </Modal>
  );
}