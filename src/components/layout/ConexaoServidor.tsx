import { useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

import { Logo, Spinner } from '@/components/common/ui';
import { servidorNoAr, USE_MOCK } from '@/services/api';

const INTERVALO_MS = 5000;

// No plano gratuito a API dorme depois de 15 minutos parada e leva alguns minutos para voltar.
// Ao abrir o app, chama /actuator/health a cada 5 s e só libera o login e a área autenticada
// quando a resposta for UP. A landing page não depende do servidor e abre na hora.
let pronto = USE_MOCK;
let verificacao: Promise<void> | null = null;
const ouvintes = new Set<() => void>();

function aguardarServidor(): Promise<void> {
  if (pronto) return Promise.resolve();
  verificacao ??= (async () => {
    while (!(await servidorNoAr())) await new Promise((r) => setTimeout(r, INTERVALO_MS));
    pronto = true;
    ouvintes.forEach((f) => f());
  })();
  return verificacao;
}

// Começa a acordar o servidor já no carregamento, enquanto a pessoa lê a landing
if (!USE_MOCK) void aguardarServidor();

export function ConexaoServidor({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [noAr, setNoAr] = useState(pronto);
  const [segundos, setSegundos] = useState(0);

  useEffect(() => {
    if (noAr) return;
    const avisar = () => setNoAr(true);
    ouvintes.add(avisar);
    void aguardarServidor();
    const t = setInterval(() => setSegundos((s) => s + 1), 1000);
    return () => {
      ouvintes.delete(avisar);
      clearInterval(t);
    };
  }, [noAr]);

  if (noAr || pathname === '/') return <>{children}</>;

  return (
    <main className="grid min-h-screen place-items-center bg-bb-bg px-4">
      <div className="card w-full max-w-sm p-6 text-center" role="status" aria-live="polite">
        <div className="flex justify-center">
          <Logo />
        </div>
        <div className="mt-6 flex items-center justify-center gap-2 text-bb-blue">
          <Spinner className="h-5 w-5" />
          <p className="font-bold">Conectando ao servidor…</p>
        </div>
        <p className="mt-3 text-sm text-bb-muted">
          {segundos < 10
            ? 'Só um instante.'
            : 'O servidor estava em repouso e está acordando. Isso pode levar até 3 minutos na primeira vez; tentamos de novo a cada 5 segundos.'}
        </p>
        {/* Passou do tempo normal de acordar: costuma ser servidor fora do ar ou domínio não liberado no CORS */}
        {segundos >= 240 && (
          <p className="mt-3 rounded-lg bg-amber-50 p-3 text-left text-xs text-amber-900">
            Está demorando mais que o normal. Continuamos tentando. Se não conectar, avise o back-end com o horário e o endereço deste site: o servidor pode estar fora do ar ou este domínio não estar liberado no CORS.
          </p>
        )}
      </div>
    </main>
  );
}
