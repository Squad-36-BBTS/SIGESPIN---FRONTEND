import { Info, LogIn, RotateCcw } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';

import { Campo, Logo, Spinner } from '@/components/common/ui';
import { useAuth } from '@/hooks';
import { mensagemErro, USE_MOCK } from '@/services/api';
import { resetarMock } from '@/services/mock/mockServer';
import { SENHA_DEMO, USUARIOS, USUARIOS_SELETOR } from '@/services/mock/seed';
import { rotuloUsuario } from '@/utils/constants';

// Entrada simples usada quando o fluxo de acesso (landing e login) não está nesta versão.
// No modo demonstração, entra com os usuários simulados; com a API real, é um login por e-mail e senha.
export default function EntrarSimuladoPage() {
  const { entrar, autenticado } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [entrando, setEntrando] = useState<number | null>(null);
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const destino = (location.state as { de?: string } | null)?.de ?? '/app';

  if (autenticado) return <Navigate to={destino} replace />;

  const entrarComo = async (id: number, emailUsuario: string, senhaUsuario: string) => {
    setEntrando(id);
    setErro(null);
    try {
      await entrar(emailUsuario, senhaUsuario);
      navigate(destino, { replace: true });
    } catch (er) {
      if (USE_MOCK) toast.error(mensagemErro(er));
      else setErro(mensagemErro(er));
      setEntrando(null);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !senha) return setErro('Informe o e-mail e a senha.');
    void entrarComo(0, email.trim(), senha);
  };

  return (
    <main className="grid min-h-screen place-items-center bg-bb-bg px-4 py-10">
      <div className="card w-full max-w-md p-6">
        <Logo />
        {params.get('expirado') && (
          <div className="mt-5 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0" /> Sua sessão expirou. Entre novamente.
          </div>
        )}
        {USE_MOCK ? (
          <>
            <h1 className="mt-6 text-xl font-bold">Entrar como</h1>
            <p className="mt-1 text-sm text-bb-muted">Login simulado. A landing page e o login completo fazem parte do fluxo de acesso.</p>
            <div className="mt-5 grid gap-2">
              {USUARIOS_SELETOR.map((id) => USUARIOS.find((x) => x.id === id)!).map((u) => (
                <button
                  key={u.id}
                  className="flex items-center gap-3 rounded-lg border border-bb-line px-3 py-2.5 text-left transition hover:border-bb-blue hover:bg-bb-blue-light"
                  onClick={() => entrarComo(u.id, u.email, SENHA_DEMO)}
                  disabled={entrando !== null}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">{u.nome}</span>
                    <span className="block truncate text-[11px] text-bb-muted">{rotuloUsuario(u)}</span>
                  </span>
                  {entrando === u.id ? <Spinner /> : <LogIn className="h-4 w-4 text-bb-muted" />}
                </button>
              ))}
            </div>
            <button
              className="btn-ghost btn-sm mt-4"
              onClick={() => {
                resetarMock();
                toast.success('Dados simulados restaurados.');
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" /> Restaurar dados
            </button>
          </>
        ) : (
          <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
            <h1 className="text-xl font-bold">Entrar</h1>
            <Campo label="E-mail" htmlFor="email">
              <input id="email" type="email" autoComplete="username" className="input h-11" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Campo>
            <Campo label="Senha" htmlFor="senha">
              <input id="senha" type="password" autoComplete="current-password" className="input h-11" value={senha} onChange={(e) => setSenha(e.target.value)} />
            </Campo>
            {erro && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700" role="alert">
                {erro}
              </p>
            )}
            <button type="submit" className="btn-primary h-11 w-full" disabled={entrando !== null}>
              {entrando !== null ? <Spinner /> : <LogIn className="h-4 w-4" />} Entrar
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
