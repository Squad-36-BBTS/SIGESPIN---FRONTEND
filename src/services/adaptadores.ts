// Conversões entre o formato da API publicada e os tipos de domain.ts (guia de integração, seção 5).
// As telas só conhecem domain.ts; tudo o que muda de nome ou de forma é resolvido aqui.
import type {
  AnaliseIaResponse,
  ArenaTipo,
  Campanha,
  ConfiguracaoKanban,
  EtapaKanban,
  Evidencia,
  Interacao,
  Notificacao,
  Pagina,
  PerfilUsuario,
  PropostaConfiguracao,
  Recomendacao,
  ScoresRadar,
  StatusGovernanca,
  StatusRecomendacao,
  TipoTerminal,
  UsuarioResumo,
} from '@/types/domain';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Json = any;

// ---------------- Paginação ----------------

// O back-end pagina com ?page=0&size=20 e responde { conteudo, pagina, tamanho, totalElementos, ... }
export const paraPagina = <T>(p: Json, item: (x: Json) => T = (x) => x): Pagina<T> => ({
  itens: (p?.conteudo ?? []).map(item),
  total: p?.totalElementos ?? 0,
  pagina: p?.pagina ?? 0,
  tamanho: p?.tamanho ?? 0,
});

export const paraLista = <T>(p: Json, item: (x: Json) => T = (x) => x): T[] => (Array.isArray(p) ? p : (p?.conteudo ?? [])).map(item);

// Tira filtros vazios: o back-end recusa enum vazio (arena=) com 400 REQUISICAO_INVALIDA
export function semVazios<T extends object>(filtro: T): Partial<T> {
  return Object.fromEntries(Object.entries(filtro).filter(([, v]) => v !== '' && v !== null && v !== undefined)) as Partial<T>;
}

// ---------------- Pessoas ----------------

// Recomendações e propostas trazem só ids. Os nomes vêm de GET /usuarios, que só o Analista e o
// Especialista podem chamar; para o Demandante (ou um id desconhecido) mostramos o id.
export type MapaUsuarios = Map<number, { nome: string; perfil: PerfilUsuario }>;

export const pessoa = (id: number | null | undefined, mapa: MapaUsuarios, eu?: { id: number; nome: string } | null): UsuarioResumo | null => {
  if (id == null) return null;
  if (eu && eu.id === id) return { id, nome: eu.nome };
  return { id, nome: mapa.get(id)?.nome ?? `Usuário #${id}` };
};

// ---------------- IA ----------------

export const paraAnaliseIa = (r: Json): AnaliseIaResponse => ({
  hipoteseSolucao: r?.hipotese ?? '',
  trlSugerido: Math.min(9, Math.max(1, Number(r?.trlInicial) || 1)),
  observacoes: r?.justificativaArena || undefined,
  arenaSugerida: (r?.arenaSugerida as ArenaTipo) ?? undefined,
  potencialLeiDoBem: typeof r?.potencialLeiDoBem === 'boolean' ? r.potencialLeiDoBem : undefined,
  scoresRadar: r?.scoresRadar
    ? (Object.fromEntries((['negocio', 'produto', 'time', 'receita'] as const).map((k) => [k, Number(r.scoresRadar[k]) || 0])) as unknown as ScoresRadar)
    : undefined,
});

// ---------------- Ações de mobilização ----------------

// O back-end guarda só { id, nome, descricao }: os demais campos ficam vazios e as telas os escondem
export const paraCampanha = (a: Json): Campanha => ({
  id: a.id,
  titulo: a.nome ?? a.titulo ?? '',
  descricao: a.descricao ?? '',
  tipo: 'OUTRA',
  tema: '',
  inicio: '',
  fim: '',
  status: 'ABERTA',
});

// ---------------- Kanban ----------------

// Mesma tabela de cores do back-end (EtapaResumoResponse)
const CORES_POR_CODIGO: Record<string, string> = {
  IDEACAO: '#F59E0B',
  POC: '#0EA5E9',
  MVP: '#6366F1',
  CONCLUIDO: '#10B981',
  DESCONTINUADO: '#F43F5E',
};
export const corDaEtapa = (codigo: string) => CORES_POR_CODIGO[codigo] ?? '#64748B';

const paraEtapa = (e: Json): EtapaKanban => {
  // Na configuração, "terminal" é o tipo (CONCLUSAO, DESCONTINUACAO ou null)
  const tipo: TipoTerminal | null = typeof e.terminal === 'string' ? e.terminal : (e.tipoTerminal ?? null);
  return {
    id: e.id,
    codigo: e.codigo,
    nome: e.nome,
    descricao: e.descricao ?? '',
    ordem: e.ordem,
    cor: e.cor ?? corDaEtapa(e.codigo),
    ativa: e.ativa !== false,
    tipoTerminal: tipo,
    terminal: tipo !== null || e.terminal === true,
    versao: e.versao ?? 0,
  };
};

export const paraConfiguracao = (c: Json): ConfiguracaoKanban => ({
  etapas: (c?.etapas ?? []).map(paraEtapa).sort((a: EtapaKanban, b: EtapaKanban) => a.ordem - b.ordem),
  transicoes: (c?.transicoes ?? []).map((t: Json) => ({
    id: t.id,
    origemId: t.origemId ?? t.origem?.id,
    destinoId: t.destinoId ?? t.destino?.id,
    exigeGovernanca: !!t.exigeGovernanca,
    ativa: t.ativa !== false,
    versao: t.versao ?? 0,
  })),
});

export const paraProposta =
  (mapa: MapaUsuarios, eu?: { id: number; nome: string } | null) =>
  (p: Json): PropostaConfiguracao => {
    const base = {
      id: p.id,
      justificativa: p.justificativa ?? '',
      autor: pessoa(p.solicitanteId, mapa, eu) ?? { id: 0, nome: '—' },
      status: p.status as StatusGovernanca,
      encerradaPor: pessoa(p.responsavelEncerramentoId, mapa, eu),
      justificativaEncerramento: p.justificativaEncerramento ?? null,
      encerradaEm: p.encerradoEm ?? null,
      criadaEm: p.criadoEm,
    };
    if (p.tipo === 'COLUNA') return { ...base, tipo: 'COLUNA', proposta: { codigo: p.coluna?.codigo, nome: p.coluna?.nome, ordem: p.coluna?.ordem, terminal: p.coluna?.terminal ?? null } };
    return { ...base, tipo: 'TRANSICAO', proposta: { origemId: p.percurso?.origemId, destinoId: p.percurso?.destinoId, exigeGovernanca: !!p.percurso?.exigeGovernanca } };
  };

// ---------------- Projeto ----------------

// Resposta do POST /comentarios: criadoEm e perfil dentro do autor
export const paraInteracao = (i: Json): Interacao => ({
  id: i.id,
  projetoId: i.projetoId,
  autor: { id: i.autor?.id, nome: i.autor?.nome },
  perfil: i.perfil ?? i.autor?.perfil,
  texto: i.texto,
  criadaEm: i.criadaEm ?? i.criadoEm,
});

// EvidenciaResponse do upload: { ..., enviadaPorId, downloadUrl }
export const paraEvidencia = (e: Json, eu?: { id: number; nome: string } | null): Evidencia => ({
  id: e.id,
  projetoId: e.projetoId,
  nomeArquivo: e.nomeArquivo,
  tipoArquivo: e.tipoArquivo ?? '',
  tamanhoBytes: e.tamanhoBytes ?? undefined,
  dataUpload: e.dataUpload,
  enviadaPor: e.enviadaPor ?? (e.enviadaPorId != null ? { id: e.enviadaPorId, nome: eu && eu.id === e.enviadaPorId ? eu.nome : `Usuário #${e.enviadaPorId}` } : { id: 0, nome: '—' }),
  estadoEnvio: 'ENVIADO',
  downloadUrl: e.downloadUrl,
});

// O downloadUrl já começa com /api, e a baseURL também termina em /api: tira o prefixo para não virar /api/api
export const caminhoDownload = (downloadUrl: string) => downloadUrl.replace(/^\/api(?=\/)/, '');

// ---------------- Recomendações e notificações ----------------

export const paraRecomendacao =
  (mapa: MapaUsuarios, eu?: { id: number; nome: string } | null) =>
  (r: Json): Recomendacao => ({
    id: r.id,
    // O back-end já manda autor, destinatário e projeto resolvidos; o mapa de usuários fica como reserva
    autor: r.autor ? { id: r.autor.id, nome: r.autor.nome } : pessoa(r.autorId, mapa, eu) ?? { id: 0, nome: '—' },
    autorPerfil: r.autor?.perfil ?? mapa.get(r.autorId)?.perfil ?? null,
    destinatario: r.destinatario
      ? { id: r.destinatario.id, nome: r.destinatario.nome }
      : pessoa(r.destinatarioId, mapa, eu) ?? { id: 0, nome: '—' },
    titulo: r.titulo,
    descricao: r.descricao,
    status: r.status as StatusRecomendacao,
    projeto: r.projeto ?? (r.projetoId != null ? { id: r.projetoId, titulo: `Projeto #${r.projetoId}` } : null),
    justificativaEncerramento: r.justificativaEncerramento ?? null,
    encerradaEm: r.encerradoEm ?? null,
    criadaEm: r.criadoEm,
  });

export const paraNotificacao = (n: Json): Notificacao => ({
  id: n.id,
  mensagem: n.mensagem,
  projetoId: n.projetoId,
  projetoTitulo: n.projetoTitulo,
  autor: n.autor ?? null,
  criadaEm: n.criadaEm,
});
