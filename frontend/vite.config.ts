import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

function apiLocal(): Plugin {
  return {
    name: "api-local",
    configureServer(server) {
      server.middlewares.use("/api/buscar", async (req, res) => {
        try {
          const modulo = await server.ssrLoadModule("/api/buscar.ts");
          const url = (req as { originalUrl?: string }).originalUrl ?? req.url ?? "";
          const resposta: Response = await modulo.GET(new Request(`http://localhost${url}`));
          res.statusCode = resposta.status;
          resposta.headers.forEach((valor, nome) => res.setHeader(nome, valor));
          res.end(await resposta.text());
        } catch (e) {
          res.statusCode = 500;
          res.end(JSON.stringify({ erro: String(e) }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), apiLocal()],
});