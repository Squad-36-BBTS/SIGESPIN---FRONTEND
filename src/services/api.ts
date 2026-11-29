import axios, { AxiosError } from 'axios';

import { ApiError, type ApiErrorResponse } from '@/types/api';

export const TOKEN_KEY = '@SIGES_PIN:token';
export const USUARIO_KEY = '@SIGES_PIN:usuario';

// true = banco em memória (src/services/mock); false = API publicada (VITE_API_BASE_URL)
export const USE_MOCK = (import.meta.env.VITE_USE_MOCK ?? 'true') !== 'false';

export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL || '/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

// Saúde do servidor: fica fora de /api e não pede token. No plano gratuito a API dorme
// depois de 15 minutos parada e leva alguns minutos para voltar.
export const URL_SAUDE = `${API_BASE_URL.replace(/\/api\/?$/, '')}/actuator/health`;

export async function servidorNoAr(): Promise<boolean> {
  try {
    const { data } = await axios.get(URL_SAUDE, { timeout: 10000 });
    return data?.status === 'UP';
  } catch {
    return false;
  }
}

// Injeta o JWT salvo
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token && config.headers) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// O back-end manda os erros de validação como ["campo: mensagem"]; as telas mostram cada um no seu campo
function detalhesPorCampo(d: ApiErrorResponse['detalhes']): ApiErrorResponse['detalhes'] {
  if (!Array.isArray(d)) return d;
  const campos: Record<string, string> = {};
  for (const linha of d) {
    const i = linha.indexOf(': ');
    if (i <= 0) return d;
    campos[linha.slice(0, i).split('.').pop()!] = linha.slice(i + 2);
  }
  return Object.keys(campos).length ? campos : d;
}

// Converte qualquer erro para ApiError e trata sessão expirada (401)
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorResponse>) => {
    const status = error.response?.status ?? 0;
    const body = error.response?.data;
    const cabecalhos = error.response?.headers ?? {};
    const requestId = (cabecalhos['x-request-id'] as string | undefined) ?? undefined;
    const retryAfter = Number(cabecalhos['retry-after']) || undefined;

    if (status === 401 && !error.config?.url?.includes('/auth/login')) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USUARIO_KEY);
      // Só a área autenticada volta ao login; a landing e o cadastro seguem abertos
      if (window.location.pathname.startsWith('/app')) window.location.href = '/login?expirado=true';
    }

    if (body?.codigo) return Promise.reject(new ApiError(status, body.codigo, body.mensagem, detalhesPorCampo(body.detalhes), { retryAfter, requestId }));
    if (error.code === 'ECONNABORTED' || !error.response) return Promise.reject(new ApiError(0, 'SEM_CONEXAO', 'Servidor indisponível, tente de novo.'));
    if (status === 413) return Promise.reject(new ApiError(413, 'ARQUIVO_MUITO_GRANDE', 'O arquivo passa de 10 MB.'));
    return Promise.reject(new ApiError(status, 'ERRO_INESPERADO', 'Ocorreu um erro inesperado.', undefined, { requestId }));
  },
);

// Mensagem para o usuário, conforme a tabela de erros do guia de integração
export function mensagemErro(e: unknown): string {
  if (!(e instanceof ApiError)) return 'Ocorreu um erro inesperado.';
  switch (e.codigo) {
    case 'CREDENCIAIS_INVALIDAS':
      return 'E-mail ou senha inválidos.';
    case 'ACESSO_NEGADO':
      return 'Seu perfil não tem permissão para esta ação.';
    case 'CONFLITO_ESTADO':
      return `${e.message} Recarregamos as informações.`;
    case 'CONFLITO_CONCORRENCIA':
      return 'Outra pessoa alterou estes dados. Recarregue para ver a versão mais recente.';
    case 'LIMITE_IA':
    case 'LIMITE_SOLICITACOES':
      return e.retryAfter ? `Muitas chamadas seguidas. Tente de novo em ${e.retryAfter} s.` : 'Muitas chamadas seguidas. Aguarde um pouco e tente de novo.';
    case 'ARMAZENAMENTO_INDISPONIVEL':
      return 'O armazenamento de arquivos está indisponível. Tente de novo mais tarde.';
    case 'ERRO_INTERNO':
    case 'ERRO_INESPERADO':
      return e.requestId ? `Erro inesperado no servidor. Informe ao back-end o código ${e.requestId}, o horário e a ação.` : 'Ocorreu um erro inesperado.';
  }
  if (e.status === 403) return 'Seu perfil não tem permissão para esta ação.';
  if (e.status === 409) return e.message || 'Outra pessoa alterou estes dados. Recarregamos as informações.';
  return e.message;
}
