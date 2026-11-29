# Integração do front-end com a API publicada

O que foi feito a partir do guia "SIGESPIN — Guia de Integração do Frontend com a API" (Luis, 23/11 e 25/11). O contrato foi conferido no código do back-end (`main`, PRs #16 a #19). As telas continuam usando os tipos de `src/types/domain.ts`. Caminhos, nomes de campo e paginação do back-end são resolvidos em `src/services/index.ts` e `src/services/adaptadores.ts`.

## Como ligar

| Onde | Variáveis |
|---|---|
| Vercel | `VITE_USE_MOCK=false` e `VITE_API_BASE_URL=https://sigespin-backend.onrender.com/api`. Depois de mudar, faça um novo deploy (o Vite grava os valores no build). |
| Sua máquina | `VITE_USE_MOCK=false`, `VITE_API_BASE_URL=/api` e `API_PROXY=https://sigespin-backend.onrender.com` num `.env.local`. O proxy do Vite repassa `/api` e `/actuator`, sem depender do CORS. |
| Demonstração | `VITE_USE_MOCK=true` (padrão). Nada muda. |

**CORS (conferido em 28/11).** Hoje a API só libera `https://sigespin-frontend.vercel.app`. `http://localhost:3000` e `http://127.0.0.1:3000` recebem 403, embora o guia diga que estão liberados. Por isso, na máquina, use o proxy. Na Vercel, o domínio do projeto precisa ser exatamente esse, ou o Luis precisa incluir o domínio em `CORS_ALLOWED_ORIGINS` no Render.

## Correções do guia (F-01 a F-12)

| # | O que foi feito | Onde |
|---|---|---|
| F-01 | Variáveis documentadas para os três modos. | `.env.example`, `vite.config.ts` |
| F-02 | Tela "Conectando ao servidor…": chama `/actuator/health` a cada 5 s e só libera o login e a área autenticada quando a resposta é `UP`. A landing abre na hora. Depois de 4 minutos, explica o que pode ser (servidor fora do ar ou domínio fora do CORS). | `components/layout/ConexaoServidor.tsx`, `App.tsx` |
| F-03 | Adaptadores para paginação, IA, ações de mobilização, configuração do Kanban (cor pelo código), propostas, comentários, evidências, recomendações e notificações. | `services/adaptadores.ts` |
| F-04 | Caminhos novos: propostas (`/colunas` e `/percursos`), solicitação de avanço (`/solicitacoes-transicao`), decisão (`PATCH`) e cancelamento de governança, validação de entrega (dentro do projeto) e conversão de recomendação. | `services/index.ts` |
| F-05 | `evidenciaIds` → `evidenciasIds`, `decisao` → `aprovada`, `descricaoDor` → `descricao` na IA. | `services/index.ts` |
| F-06 | Comprovantes enviados um por um, no campo `arquivo`, com estado por arquivo. Se um falhar, os já enviados ficam no projeto e só o que falhou é reenviado. | `components/projeto/evidencias.tsx`, `components/common/ui.tsx` |
| F-07 | Download como blob com o token, sem duplicar `/api`. Botão na aba Evidências e nas listas de evidências. | `services/index.ts`, `components/projeto/evidencias.tsx` |
| F-08 | Erros pela tabela do guia: detalhes de validação por campo, 409 de estado e de concorrência, 413, 429 com `Retry-After`, 503, 500 com o `X-Request-Id` e "Servidor indisponível, tente de novo" sem resposta. | `services/api.ts`, `types/api.ts` |
| F-09 | A matriz de permissões já esconde os botões de outros perfis. `GET /usuarios` não é chamado como Demandante: nesse caso, nomes desconhecidos aparecem como "Usuário #id". | `services/index.ts` |
| F-10 | Aviso de serviço externo perto do botão da IA, `timeout` de 30 s, selo "Sugerido pela IA" nos campos preenchidos, contagem regressiva no 429 e cadastro manual se a IA falhar. A arena sugerida aparece como informação: a demanda continua começando em "A definir". | `fluxos/demandante/NovaDemandaPage.tsx` |
| F-11 | `GET /auth/me` ao reabrir com token salvo. Um 401 limpa a sessão e leva a `/login?expirado=true` ("Sua sessão expirou"). O login sem o fluxo de acesso vira e-mail e senha quando `VITE_USE_MOCK=false`. | `contexts/AuthContext.tsx`, `pages/public/EntrarSimuladoPage.tsx` |
| F-12 | Resolvido no back-end em 25/11: a lista do portfólio e o detalhe vêm completos. | — |

### Campos que o back-end não guarda

Com `VITE_USE_MOCK=false`, estes campos ficam escondidos, com explicação, para ninguém preencher algo que se perderia:

- descrição e cor da coluna do Kanban (a cor vem do código);
- leitura do radar no registro de TRL;
- descrição do comprovante.

No pedido de acesso, área e perfil vão no fim da justificativa, porque o back-end só guarda nome, e-mail e justificativa.

## Como foi testado (28/11)

- **Contrato.** 47 verificações rodando os serviços reais (`VITE_USE_MOCK=false`) contra respostas no formato dos DTOs Java: rota, método, corpo, conversão e erros. Nenhuma rota fora do contrato e nenhum `/api/api`.
- **API publicada, pelo proxy.** Tela de conexão, login sem atalhos simulados, login errado ("E-mail ou senha inválidos.") e token inválido (volta ao login com "Sua sessão expirou").
- **Modo demonstração.** Sugestão da IA com os selos e o aviso, anexo com falha no meio e reenvio só do que falhou, download explicando que não há arquivo guardado. Sem erros no console.
- **Falta.** O checklist por perfil da seção 8 do guia, com os usuários `@sigespin.demo`, precisa das senhas, que estão com o Luis.
