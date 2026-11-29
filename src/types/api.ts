export interface ApiErrorResponse {
  status: number;
  codigo: string;
  mensagem: string;
  detalhes?: Record<string, string> | string[];
  timestamp: string;
}

export class ApiError extends Error {
  status: number;
  codigo: string;
  detalhes?: ApiErrorResponse['detalhes'];
  retryAfter?: number; // segundos, em respostas 429
  requestId?: string; // cabeçalho X-Request-Id, para o back-end achar o erro

  constructor(status: number, codigo: string, mensagem: string, detalhes?: ApiErrorResponse['detalhes'], extra: { retryAfter?: number; requestId?: string } = {}) {
    super(mensagem);
    this.status = status;
    this.codigo = codigo;
    this.detalhes = detalhes;
    this.retryAfter = extra.retryAfter;
    this.requestId = extra.requestId;
  }
}
