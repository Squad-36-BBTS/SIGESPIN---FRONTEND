import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig(({ mode }) => {
  // Alvo do proxy local. Padrão: back-end rodando na máquina (localhost:8080).
  // Para usar a API publicada sem depender do CORS do Render: API_PROXY=https://sigespin-backend.onrender.com
  // com VITE_API_BASE_URL=/api. API_PROXY não tem o prefixo VITE_, então não vai para o navegador.
  const env = loadEnv(mode, process.cwd(), '');
  const alvo = env.API_PROXY || 'http://localhost:8080';
  const proxy = {
    target: alvo,
    changeOrigin: true,
    secure: true,
    // Sem o cabeçalho Origin, o servidor trata a chamada como de servidor para servidor (não é CORS)
    configure: (p: { on: (evento: 'proxyReq', f: (req: { removeHeader: (nome: string) => void }) => void) => void }) =>
      p.on('proxyReq', (req) => req.removeHeader('origin')),
  };

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      port: 3000,
      proxy: {
        '/api': proxy,
        // Saúde do servidor (tela "Conectando ao servidor…")
        '/actuator': proxy,
      },
    },
  };
});
