"use client";

import { useRouter } from "next/navigation";
import { usePathname } from "next/navigation";
import { useState, useEffect, useMemo } from "react";
import { BaseHeader } from "@/components/ui";
import PerfilModal from "../components/modals/PerfilModal";
import CambiarPasswordModal from "../components/modals/CambiarPasswordModal";

interface User {
  id: string;
  nombre_completo: string;
  correo: string;
  institucion: string | null;
  institucion_id: string | null;
  rol: string;
}

interface DocenteHeaderWrapperProps {
  user: User | null;
  isLoading?: boolean;
}

const navigationLinksBase = [
  { href: "/docente/inicio", label: "Inicio" },
  { href: "/docente/evaluaciones", label: "Evaluaciones" },
  { href: "/docente/estudiantes", label: "Estudiantes" },
];

export default function DocenteHeaderWrapper({ user, isLoading = false }: DocenteHeaderWrapperProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [loading, setLoading] = useState(isLoading);
  const [showPerfilModal, setShowPerfilModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  // Sync loading state with prop changes
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setLoading(isLoading); }, [isLoading]);

  // Listen for events from other components (like layout)
  useEffect(() => {
    const handleOpenPerfil = () => setShowPerfilModal(true);
    const handleOpenPassword = () => setShowPasswordModal(true);
    window.addEventListener("open-perfil-modal", handleOpenPerfil);
    window.addEventListener("open-password-modal", handleOpenPassword);
    return () => {
      window.removeEventListener("open-perfil-modal", handleOpenPerfil);
      window.removeEventListener("open-password-modal", handleOpenPassword);
    };
  }, []);

  // Determine active link based on current pathname
  const navigationLinks = useMemo(() => {
    return navigationLinksBase.map((link) => ({
      ...link,
      active: pathname === link.href || pathname.startsWith(link.href + "/"),
    }));
  }, [pathname]);

  const handleProfile = () => {
    setShowPerfilModal(true);
    window.dispatchEvent(new CustomEvent("open-perfil-modal"));
  };

  const handleChangePassword = () => {
    setShowPasswordModal(true);
    window.dispatchEvent(new CustomEvent("open-password-modal"));
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  return (
    <>
      <BaseHeader
        user={user}
        role="DOCENTE"
        navigationLinks={navigationLinks}
        onProfile={handleProfile}
        onChangePassword={handleChangePassword}
        onLogout={handleLogout}
        brandColor="institutional"
        isLoading={loading || !user}
      />
      <PerfilModal
        isOpen={showPerfilModal}
        onClose={() => setShowPerfilModal(false)}
        user={user}
      />
      <CambiarPasswordModal
        isOpen={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
      />
    </>
  );
}