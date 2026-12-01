// Serviços do front-end. Com VITE_USE_MOCK=true usam o banco em memória; com false chamam a API
// publicada (guia de integração do front-end com a API). As telas só recebem os tipos de domain.ts:
// caminhos, nomes de campo e paginação do back-end são resolvidos aqui e em adaptadores.ts.
import type {
  AnaliseIaRequest,
  AnaliseIaResponse,
  ArquivamentoRequest,
  AvaliacaoTrlRequest,
  Campanha,
  CancelamentoRequest,
  ConfiguracaoKanban,
  ConsultaEspecialista,
  ConsultaRequest,
  CorrecaoRequest,
  CriarProjetoRequest,
  DecisaoRequest,
  EdicaoEtapaRequest,
  EdicaoProjetoRequest,
  EdicaoTransicaoRequest,
  EntregaRequest,
  Evidencia,
  FiltroDashboard,
  FiltroPortfolio,
  Interacao,
  MetricasDashboard,
  MinhaFila,
  MovimentacaoRequest,
  Notificacao,
  NovaEtapaRequest,
  NovaTransicaoRequest,
  Pagina,
  ParecerRequest,
  PerfilUsuario,
  Projeto,
  ProjetoDetalhe,
  PropostaConfiguracao,
  PropostaRequest,
  QualificacaoRequest,
  Recomendacao,
  RecomendacaoRequest,
  SolicitacaoAcessoRequest,
  SolicitacaoAvancoRequest,
  StatusGovernanca,
  StatusRecomendacao,
  Usuario,
  ValidacaoRequest,
} from '@/types/domain';

import { ApiError } from '@/types/api';
import { areaNome, PERFIL_LABEL } from '@/utils/constants';

import {
  caminhoDownload,
  paraAnaliseIa,
  paraCampanha,
  paraConfiguracao,
  paraEvidencia,
  paraInteracao,
  paraLista,
  paraNotificacao,
  paraPagina,
  paraProposta,
  paraRecomendacao,
  semVazios,
  type MapaUsuarios,
} from './adaptadores';
import { api, USE_MOCK, USUARIO_KEY } from './api';
import * as mock from './mock/mockServer';

// Usuário logado (para mostrar o próprio nome onde o back-end manda só o id)
function eu(): Usuario | null {
  try {
    return JSON.parse(localStorage.getItem(USUARIO_KEY) ?? 'null');
  } catch {
    return null;
  }
}

// Nomes de quem aparece só por id. GET /usuarios é só para Analista e Especialista: o Demandante
// recebe 403, então nem chamamos e as telas mostram o id.
let cacheUsuarios: { usuarioId: number; mapa: Promise<MapaUsuarios> } | null = null;
function mapaUsuarios(): Promise<MapaUsuarios> {
  const u = eu();
  if (!u || u.perfil === 'DEMANDANTE') return Promise.resolve(new Map());
  if (cacheUsuarios?.usuarioId !== u.id) {
    const mapa = api
      .get('/usuarios')
      .then(({ data }) => new Map(paraLista<Usuario>(data).map((x) => [x.id, { nome: x.nome, perfil: x.perfil }])) as MapaUsuarios)
      .catch(() => new Map() as MapaUsuarios);
    cacheUsuarios = { usuarioId: u.id, mapa };
  }
  return cacheUsuarios.mapa;
}

const LISTA_COMPLETA = { page: 0, size: 100 };
const STATUS_PROPOSTA: StatusGovernanca[] = ['PENDENTE', 'APROVADA', 'REJEITADA', 'CANCELADA'];

export const authService = {
  async login(email: string, senha: string): Promise<{ token: string; usuario: Usuario }> {
    if (USE_MOCK) return mock.login(email, senha);
    return (await api.post('/auth/login', { email, senha })).data;
  },
  async logout(): Promise<void> {
    cacheUsuarios = null;
    if (USE_MOCK) return;
    await api.post('/auth/logout').catch(() => undefined);
  },
  // Recarrega o usuário a partir do token salvo; um 401 leva ao login com "sessão expirada"
  async eu(): Promise<Usuario | null> {
    if (USE_MOCK) return eu();
    return (await api.get('/auth/me')).data;
  },
  // Não existe autocadastro: a tela de cadastro envia um pedido de acesso (sempre 202).
  // O back-end guarda só nome, e-mail e justificativa (até 1000): área e perfil vão no fim do texto.
  async solicitarAcesso(dados: SolicitacaoAcessoRequest): Promise<void> {
    if (USE_MOCK) return mock.solicitarAcesso(dados);
    const extra = `\n\nÁrea: ${areaNome(dados.areaId)} · Perfil pretendido: ${PERFIL_LABEL[dados.perfil]}`;
    const justificativa = `${dados.justificativa.trim().slice(0, 1000 - extra.length)}${extra}`;
    await api.post('/auth/solicitacoes-acesso', { nome: dados.nome, email: dados.email, justificativa });
  },
};

export const usuarioService = {
  async listar(perfil?: PerfilUsuario): Promise<Usuario[]> {
    if (USE_MOCK) return mock.listarUsuarios(perfil);
    // Só Analista e Especialista: para o Demandante o back-end responde 403
    return paraLista<Usuario>((await api.get('/usuarios', { params: semVazios({ perfil, ativo: true }) })).data);
  },
};

export const iaService = {
  async analisarDemanda(req: AnaliseIaRequest): Promise<AnaliseIaResponse> {
    if (USE_MOCK) return mock.analisarDemanda(req);
    // O campo do back-end é "descricao"; a resposta muda de nome (adaptadores.paraAnaliseIa)
    const { data } = await api.post('/ia/analisar-demanda', { titulo: req.titulo, descricao: req.descricaoDor }, { timeout: 30000 });
    return paraAnaliseIa(data);
  },
};

export const campanhaService = {
  async listar(): Promise<Campanha[]> {
    if (USE_MOCK) return mock.listarCampanhas();
    return paraLista((await api.get('/acoes-mobilizacao')).data, paraCampanha);
  },
};

export const kanbanService = {
  async configuracao(): Promise<ConfiguracaoKanban> {
    if (USE_MOCK) return mock.obterConfiguracao();
    return paraConfiguracao((await api.get('/kanban/configuracao')).data);
  },
  // O back-end não guarda descrição nem cor da coluna (a cor vem do código)
  async criarEtapa(req: NovaEtapaRequest): Promise<void> {
    if (USE_MOCK) return mock.criarEtapa(req);
    await api.post('/kanban/etapas', { codigo: req.codigo, nome: req.nome, ordem: req.ordem, terminal: req.terminal });
  },
  async editarEtapa(id: number, req: EdicaoEtapaRequest): Promise<void> {
    if (USE_MOCK) return mock.editarEtapa(id, req);
    await api.put(`/kanban/etapas/${id}`, { nome: req.nome, ordem: req.ordem, ativa: req.ativa, versao: req.versao });
  },
  async criarTransicao(req: NovaTransicaoRequest): Promise<void> {
    if (USE_MOCK) return mock.criarTransicao(req);
    await api.post('/kanban/transicoes', { origemId: req.origemId, destinoId: req.destinoId, exigeGovernanca: req.exigeGovernanca });
  },
  async editarTransicao(id: number, req: EdicaoTransicaoRequest): Promise<void> {
    if (USE_MOCK) return mock.editarTransicao(id, req);
    await api.put(`/kanban/transicoes/${id}`, { exigeGovernanca: req.exigeGovernanca, ativa: req.ativa, versao: req.versao });
  },
};

export const propostaService = {
  async listar(status: StatusGovernanca | '' = ''): Promise<PropostaConfiguracao[]> {
    if (USE_MOCK) return mock.listarPropostas(status);
    // O back-end filtra um status por vez (padrão PENDENTE): "todos" junta as quatro listas
    const status_ = status ? [status] : STATUS_PROPOSTA;
    const [mapa, ...paginas] = await Promise.all([mapaUsuarios(), ...status_.map((s) => api.get('/kanban/propostas', { params: { status: s, ...LISTA_COMPLETA } }))]);
    const converter = paraProposta(mapa, eu());
    return paginas.flatMap(({ data }) => paraLista(data, converter)).sort((a, b) => String(b.criadaEm).localeCompare(String(a.criadaEm)));
  },
  async propor(req: PropostaRequest): Promise<PropostaConfiguracao> {
    if (USE_MOCK) return mock.proporConfiguracao(req);
    const rota = req.tipo === 'COLUNA' ? '/kanban/propostas/colunas' : '/kanban/propostas/percursos';
    const proposta =
      req.tipo === 'COLUNA'
        ? { codigo: req.proposta.codigo, nome: req.proposta.nome, ordem: req.proposta.ordem, terminal: req.proposta.terminal }
        : { origemId: req.proposta.origemId, destinoId: req.proposta.destinoId, exigeGovernanca: req.proposta.exigeGovernanca };
    const { data } = await api.post(rota, { proposta, justificativa: req.justificativa });
    return paraProposta(await mapaUsuarios(), eu())(data);
  },
  async decidir(id: number, req: DecisaoRequest): Promise<void> {
    if (USE_MOCK) return mock.decidirProposta(id, req);
    await api.post(`/kanban/propostas/${id}/decisao`, req);
  },
  async cancelar(id: number, req: CancelamentoRequest): Promise<void> {
    if (USE_MOCK) return mock.cancelarProposta(id, req);
    await api.post(`/kanban/propostas/${id}/cancelamento`, req);
  },
};

export const projetoService = {
  async listar(filtro: FiltroPortfolio = {}): Promise<Pagina<Projeto>> {
    if (USE_MOCK) return mock.listarProjetos(filtro);
    return paraPagina<Projeto>((await api.get('/projetos', { params: semVazios(filtro) })).data);
  },
  async obter(id: number): Promise<ProjetoDetalhe> {
    if (USE_MOCK) return mock.obterProjeto(id);
    return (await api.get(`/projetos/${id}`)).data;
  },
  async criar(req: CriarProjetoRequest): Promise<Projeto> {
    if (USE_MOCK) return mock.criarProjeto(req);
    const { recomendacaoId, ...dados } = req;
    // Vinda de uma recomendação, a demanda nasce pela rota de conversão, que devolve o id do projeto
    if (recomendacaoId) {
      const { data } = await api.post(`/recomendacoes/${recomendacaoId}/conversao`, dados);
      return (await api.get(`/projetos/${data.projetoId}`)).data;
    }
    return (await api.post('/projetos', dados)).data;
  },
  async comentar(id: number, texto: string): Promise<Interacao> {
    if (USE_MOCK) return mock.comentar(id, texto);
    return paraInteracao((await api.post(`/projetos/${id}/interacoes`, { texto })).data);
  },
  async qualificar(id: number, req: QualificacaoRequest): Promise<void> {
    if (USE_MOCK) return mock.registrarQualificacao(id, req);
    await api.post(`/projetos/${id}/qualificacoes`, req);
  },
  async avaliarTrl(id: number, req: AvaliacaoTrlRequest): Promise<void> {
    if (USE_MOCK) return mock.registrarAvaliacaoTrl(id, req);
    // Com radar, a mesma chamada grava a leitura (INICIAL se o projeto ainda não tiver uma, senão ATUAL)
    await api.post(`/projetos/${id}/avaliacoes-trl`, {
      nivel: req.nivel,
      justificativa: req.justificativa,
      evidenciasIds: req.evidenciaIds,
      radar: req.radar,
    });
  },
  async moverDireto(id: number, req: MovimentacaoRequest): Promise<{ destino: string }> {
    if (USE_MOCK) return mock.moverDireto(id, req);
    const { data } = await api.post(`/projetos/${id}/movimentacoes`, req);
    // A resposta traz só destinoId: o nome vem da configuração do quadro
    const etapa = (await kanbanService.configuracao().catch(() => null))?.etapas.find((e) => e.id === data.destinoId);
    return { destino: etapa?.nome ?? 'a nova etapa' };
  },
  async solicitarAvanco(id: number, req: SolicitacaoAvancoRequest): Promise<void> {
    if (USE_MOCK) return mock.solicitarAvanco(id, req);
    await api.post(`/projetos/${id}/solicitacoes-transicao`, { transicaoId: req.transicaoId, justificativa: req.justificativa, evidenciasIds: req.evidenciaIds });
  },
  async editar(id: number, req: EdicaoProjetoRequest): Promise<void> {
    if (USE_MOCK) return mock.editarProjeto(id, req);
    await api.put(`/projetos/${id}`, req);
  },
  async alterarArquivamento(id: number, req: ArquivamentoRequest): Promise<void> {
    if (USE_MOCK) return mock.alterarArquivamento(id, req);
    await api.put(`/projetos/${id}/arquivamento`, req);
  },
};

export const parecerService = {
  async consultar(projetoId: number, req: ConsultaRequest): Promise<ConsultaEspecialista> {
    if (USE_MOCK) return mock.consultarEspecialista(projetoId, req);
    return (await api.post(`/projetos/${projetoId}/consultas`, req)).data;
  },
  async emitir(projetoId: number, req: ParecerRequest): Promise<void> {
    if (USE_MOCK) return mock.emitirParecer(projetoId, req);
    await api.post(`/projetos/${projetoId}/pareceres`, { consultaId: req.consultaId, fundamentacao: req.fundamentacao, conclusao: req.conclusao, evidenciasIds: req.evidenciaIds });
  },
};

export const governancaService = {
  async decidir(solicitacaoId: number, req: DecisaoRequest): Promise<void> {
    if (USE_MOCK) return mock.decidirSolicitacao(solicitacaoId, req);
    await api.patch(`/kanban/solicitacoes-transicao/${solicitacaoId}/decisao`, { aprovada: req.decisao === 'APROVAR', justificativa: req.justificativa });
  },
  async cancelar(solicitacaoId: number, req: CancelamentoRequest): Promise<void> {
    if (USE_MOCK) return mock.cancelarSolicitacao(solicitacaoId, req);
    await api.post(`/kanban/solicitacoes-transicao/${solicitacaoId}/cancelamento`, req);
  },
};

export const entregaService = {
  async registrar(projetoId: number, req: EntregaRequest): Promise<void> {
    if (USE_MOCK) return mock.registrarEntrega(projetoId, req);
    await api.post(`/projetos/${projetoId}/entregas`, req);
  },
  // A rota de validação fica dentro do projeto
  async validar(projetoId: number, entregaId: number, req: ValidacaoRequest): Promise<void> {
    if (USE_MOCK) return mock.validarEntrega(entregaId, req);
    await api.post(`/projetos/${projetoId}/entregas/${entregaId}/validacoes`, req);
  },
  async registrarCorrecao(projetoId: number, req: CorrecaoRequest): Promise<void> {
    if (USE_MOCK) return mock.registrarCorrecao(projetoId, req);
    await api.post(`/projetos/${projetoId}/correcoes`, req);
  },
};

export const evidenciaService = {
  // O back-end recebe um arquivo por chamada, no campo multipart "arquivo"; a descrição não é salva
  async anexarUm(projetoId: number, arquivo: File, descricao = ''): Promise<Evidencia> {
    if (USE_MOCK) return (await mock.anexarEvidencias(projetoId, [arquivo], descricao))[0];
    const form = new FormData();
    form.append('arquivo', arquivo);
    return paraEvidencia((await api.post(`/projetos/${projetoId}/evidencias`, form, { timeout: 60000 })).data, eu());
  },
  async anexar(projetoId: number, arquivos: File[], descricao = ''): Promise<Evidencia[]> {
    if (USE_MOCK) return mock.anexarEvidencias(projetoId, arquivos, descricao);
    const enviadas: Evidencia[] = [];
    for (const arquivo of arquivos) enviadas.push(await evidenciaService.anexarUm(projetoId, arquivo, descricao));
    return enviadas;
  },
  // Um link comum não envia o token: baixa como blob e salva com o nome original
  async baixar(ev: Evidencia): Promise<void> {
    if (USE_MOCK || !ev.downloadUrl) throw new ApiError(0, 'DOWNLOAD_SIMULADO', 'No modo demonstração o arquivo não é guardado. Com o servidor, o download traz o arquivo original.');
    const { data } = await api.get(caminhoDownload(ev.downloadUrl), { responseType: 'blob', timeout: 60000 });
    const url = URL.createObjectURL(data);
    const a = document.createElement('a');
    a.href = url;
    a.download = ev.nomeArquivo;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};

export const recomendacaoService = {
  async listar(status: StatusRecomendacao | '' = ''): Promise<Recomendacao[]> {
    if (USE_MOCK) return mock.listarRecomendacoes(status);
    const [mapa, { data }] = await Promise.all([mapaUsuarios(), api.get('/recomendacoes', { params: { status: status || undefined, ...LISTA_COMPLETA } })]);
    return paraLista(data, paraRecomendacao(mapa, eu()));
  },
  async obter(id: number): Promise<Recomendacao> {
    if (USE_MOCK) return mock.obterRecomendacao(id);
    const [mapa, { data }] = await Promise.all([mapaUsuarios(), api.get(`/recomendacoes/${id}`)]);
    return paraRecomendacao(mapa, eu())(data);
  },
  async criar(req: RecomendacaoRequest): Promise<Recomendacao> {
    if (USE_MOCK) return mock.criarRecomendacao(req);
    const [mapa, { data }] = await Promise.all([mapaUsuarios(), api.post('/recomendacoes', req)]);
    return paraRecomendacao(mapa, eu())(data);
  },
  // A conversão é o cadastro de uma demanda espontânea com recomendacaoId (projetoService.criar,
  // que usa POST /recomendacoes/{id}/conversao)
  async recusar(id: number, req: CancelamentoRequest): Promise<void> {
    if (USE_MOCK) return mock.recusarRecomendacao(id, req);
    await api.post(`/recomendacoes/${id}/recusa`, req);
  },
};

export const notificacaoService = {
  async listar(): Promise<Notificacao[]> {
    if (USE_MOCK) return mock.listarNotificacoes();
    // Da mais recente para a mais antiga, como no mock (a tela marca as primeiras como novas)
    return paraLista((await api.get('/notificacoes', { params: LISTA_COMPLETA })).data, paraNotificacao).sort((a, b) => new Date(b.criadaEm).getTime() - new Date(a.criadaEm).getTime());
  },
};

export const filaService = {
  async minha(): Promise<MinhaFila> {
    if (USE_MOCK) return mock.minhaFila();
    return (await api.get('/minha-fila')).data;
  },
};

export const dashboardService = {
  async metricas(f: FiltroDashboard = {}): Promise<MetricasDashboard> {
    if (USE_MOCK) return mock.metricas(f);
    return (await api.get('/dashboard/metricas', { params: semVazios(f) })).data;
  },
};
