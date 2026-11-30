"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { BaseHeader } from "@/components/ui";
import PerfilModal from "./components/modals/PerfilModal";
import CambiarPasswordModal from "./components/modals/CambiarPasswordModal";

interface User {
  id: string;
  nombre_completo: string;
  correo: string;
  institucion: string | null;
  institucion_id: string | null;
  rol: string;
}

const navigationLinks = [
  { href: "/alumno/inicio", label: "Inicio" },
  { href: "/alumno/evaluaciones", label: "Evaluaciones" },
  { href: "/alumno/examenes", label: "Exámenes" },
];

export default function AlumnoLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [userLoading, setUserLoading] = useState(true);
  const [showPerfilModal, setShowPerfilModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  // Skip header on exam route (fullscreen experience)
  const isExamRoute = pathname.startsWith("/alumno/examenes/") && pathname.includes("/rendir");

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          setUser({
            id: data.id,
            nombre_completo: data.nombre_completo || data.email,
            correo: data.email,
            institucion: data.institucion ?? null,
            institucion_id: data.institucion_id ?? null,
            rol: data.rol,
          });
        }
      } catch {
      } finally {
        setUserLoading(false);
      }
    };
    fetchUser();

    const handleOpenPerfil = () => setShowPerfilModal(true);
    const handleOpenPassword = () => setShowPasswordModal(true);
    window.addEventListener("open-perfil-modal", handleOpenPerfil);
    window.addEventListener("open-password-modal", handleOpenPassword);
    return () => {
      window.removeEventListener("open-perfil-modal", handleOpenPerfil);
      window.removeEventListener("open-password-modal", handleOpenPassword);
    };
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const handleProfile = () => setShowPerfilModal(true);
  const handleChangePassword = () => setShowPasswordModal(true);

  const activeLinks = navigationLinks.map((link) => ({
    ...link,
    active: pathname === link.href,
  }));

  return (
    <div className="min-h-screen bg-[var(--color-background)] flex flex-col font-sans">
      {!isExamRoute && (
        <BaseHeader
          user={user}
          role="ALUMNO"
          navigationLinks={activeLinks}
          onProfile={handleProfile}
          onChangePassword={handleChangePassword}
          onLogout={handleLogout}
          brandColor="institutional"
          isLoading={userLoading}
        />
      )}
      <main className="flex-1">{children}</main>
      <PerfilModal
        isOpen={showPerfilModal}
        onClose={() => setShowPerfilModal(false)}
        user={user}
      />
      <CambiarPasswordModal
        isOpen={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
      />
    </div>
  );
}