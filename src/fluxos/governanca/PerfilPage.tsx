import { LogOut, RotateCcw } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { Avatar, PageHeader } from "@/components/common/ui";
import { useAuth } from "@/hooks";
import { USE_MOCK } from "@/services/api";
import { resetarMock } from "@/services/mock/mockServer";
import { rotuloUsuario } from "@/utils/constants";

export default function PerfilPage() {
  const { usuario, sair } = useAuth();
  const navigate = useNavigate();
  if (!usuario) return null;

  return (
    <div className="mx-auto max-w-md">
      <PageHeader eyebrow="Conta" titulo="Meu perfil" />
      <section className="card p-6 text-center">
        <div className="flex justify-center">
          <Avatar nome={usuario.nome} tamanho="lg" />
        </div>
        <h2 className="mt-3 text-lg font-bold">{usuario.nome}</h2>
        <p className="text-sm text-bb-muted">{usuario.email}</p>
        <span className="badge mt-3 border-blue-200 bg-bb-blue-light text-bb-blue">
          {rotuloUsuario(usuario)}
        </span>
        <button
          className="btn-secondary mt-6 w-full"
          onClick={async () => {
            await sair();
            navigate("/login");
          }}
        >
          <LogOut className="h-4 w-4" /> Sair
        </button>
      </section>

      {USE_MOCK && (
        <section className="card mt-4 flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-bold">Modo demonstração</h2>
            <p className="text-sm text-bb-muted">
              Login, dados, arquivos e IA são simulados e ficam no navegador.
              Restaure o estado inicial para recomeçar os testes.
            </p>
          </div>
          <button
            className="btn-secondary"
            onClick={() => {
              resetarMock();
              toast.success("Dados de demonstração restaurados.");
            }}
          >
            <RotateCcw className="h-4 w-4" /> Restaurar dados
          </button>
        </section>
      )}
    </div>
  );
}
