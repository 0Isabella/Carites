import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { abriuLinkDeRecuperacao, linkDoEmailFalhou, supabase } from "./lib/supabase";
import { usuarios } from "./config/usuarios";
import Janela from "./components/Janela";
import Login from "./pages/Login";
import NovaSenha from "./pages/NovaSenha";
import Sala from "./pages/Sala";
import Quarto from "./pages/Quarto";
import Porta from "./pages/Porta";
import Jardim from "./pages/Jardim";
import { IdentidadeProvider } from "./lib/identidade";
import { useMusica } from "./lib/musica";

type Tela =
  | { nome: "sala" }
  | { nome: "quarto" }
  | { nome: "jardim" }
  | { nome: "porta"; usuarioId: string };

function App() {
  const [carregando, setCarregando] = useState(true);
  const [sessao, setSessao] = useState<Session | null>(null);
  const [recuperando, setRecuperando] = useState(abriuLinkDeRecuperacao);
  const [aviso, setAviso] = useState(
    linkDoEmailFalhou ? "esse link do e-mail expirou ou já foi usado. peça outro em “esqueceu a chave?”." : "",
  );
  const [tela, setTela] = useState<Tela>({ nome: "sala" });
  const { entrar: entrarMusica, suspender: suspenderMusica } = useMusica();

  useEffect(() => {
    supabase.auth.getSession().then(({ data, error }) => {
      if (!error) {
        setSessao(data.session);
      }
      setCarregando(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((evento, novaSessao) => {
      if (evento === "PASSWORD_RECOVERY") {
        setRecuperando(true);
      }
      setSessao(novaSessao);
      setCarregando(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // a música de fundo para quando a sessão acaba e volta se estava tocando quando a pessoa entrar de novo
  const usuarioId = sessao?.user.id;
  useEffect(() => {
    if (usuarioId) entrarMusica(usuarioId);
    else if (!carregando) suspenderMusica();
  }, [usuarioId, carregando, entrarMusica, suspenderMusica]);

  async function sair() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Erro ao sair:", error.message);
    }
    setTela({ nome: "sala" });
  }

  async function senhaTrocada() {
    await supabase.auth.signOut();
    setRecuperando(false);
    setTela({ nome: "sala" });
    setAviso("chave nova salva! entre com ela.");
  }

  if (carregando) {
    return (
      <Janela titulo="cárites" largura="estreita">
        <div className="janela__corpo">
          <p role="status">preparando o cárites...</p>
        </div>
      </Janela>
    );
  }

  if (recuperando) {
    return <NovaSenha aoConcluir={senhaTrocada} />;
  }

  if (!sessao) {
    return <Login aviso={aviso} />;
  }

  const eu = usuarios.find(
    (u) => u.email.toLowerCase() === sessao.user.email?.toLowerCase(),
  );

  if (!eu) {
    return (
      <Janela titulo="cárites" largura="estreita">
        <div className="janela__corpo">
          <p role="alert">Esta conta não está na lista da casa.</p>
          <button type="button" className="botao" onClick={sair}>
            sair
          </button>
        </div>
      </Janela>
    );
  }

  if (tela.nome === "jardim") {
    return (
      <IdentidadeProvider>
        <Jardim voltarParaSala={() => setTela({ nome: "sala" })} />
      </IdentidadeProvider>
    );
  }

  if (tela.nome === "quarto") {
    return (
      <IdentidadeProvider>
      <Quarto
        eu={eu}
        irParaSala={() => setTela({ nome: "sala" })}
        irParaPorta={() => setTela({ nome: "porta", usuarioId: eu.id })}
        sair={sair}
      />
      </IdentidadeProvider>
    );
  }

  if (tela.nome === "porta") {
    const dona = usuarios.find((u) => u.id === tela.usuarioId);

    if (dona) {
      return (
        <IdentidadeProvider>
        <Porta
          dona={dona}
          ehMinha={dona.id === eu.id}
          voltar={() =>
            setTela(dona.id === eu.id ? { nome: "quarto" } : { nome: "sala" })
          }
        />
        </IdentidadeProvider>
      );
    }
  }

  return (
    <IdentidadeProvider>
    <Sala
      eu={eu}
      irParaQuarto={() => setTela({ nome: "quarto" })}
      irParaPorta={(usuarioId) => setTela({ nome: "porta", usuarioId })}
      irParaJardim={() => setTela({ nome: "jardim" })}
      sair={sair}
    />
    </IdentidadeProvider>
  );
}

export default App;