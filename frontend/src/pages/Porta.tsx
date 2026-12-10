import { useEffect, useState } from "react";
import Janela from "../components/Janela";
import { lerQuartoPublico, type QuartoPublico } from "../lib/dadosQuarto";
import { preposicaoDo, useIdentidade } from "../lib/identidade";
import type { Usuario } from "../config/usuarios";
import "../styles/porta.css";

interface PortaProps {
  dona: Usuario;
  ehMinha: boolean;
  voltar: () => void;
}

function Porta({ dona, ehMinha, voltar }: PortaProps) {
  const identidade = useIdentidade(dona.id, dona.nome);
  const [info, setInfo] = useState<QuartoPublico>({});
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    lerQuartoPublico(dona.nome).then(({ dados, erro }) => {
      if (!ativo) return;
      setInfo(dados);
      setErro(erro ? "não consegui abrir a porta agora." : "");
      setCarregando(false);
    });
    return () => {
      ativo = false;
    };
  }, [dona.nome]);

  const comidas = (info.comidas ?? "").split(",").map((c) => c.trim()).filter(Boolean);
  const desejos = (info.desejos ?? "").split("\n").map((d) => d.trim()).filter(Boolean);
  const vazio = <span className="texto-pequeno">ainda não preencheu</span>;

  return (
    <Janela
      titulo="cárites / porta de visita"
      largura="media"
      acoes={
        <button type="button" className="botao-borda" onClick={voltar}>
          {ehMinha ? "voltar ao meu quarto" : "voltar para a sala"}
        </button>
      }
    >
      <div className="porta">
        <div className="porta__lateral">
          <img
            src={dona.avatar}
            alt=""
            width="200"
            height="200"
            className="avatar-redondo porta__avatar"
          />
          <p className="cartao porta__status">status: {info.status ?? "—"}</p>
        </div>

        <div className="porta__conteudo">
          <h1>porta {preposicaoDo(identidade.pronome)} {identidade.nome}</h1>
          {info.frase && <p className="porta__frase">“{info.frase}”</p>}
          {carregando && <p role="status">abrindo a porta...</p>}
          {erro && <p role="alert">{erro}</p>}

          <section className="cartao cartao--verde" aria-labelledby="sobre">
            <h2 id="sobre">sobre mim</h2>
            <div>
              <strong>música do momento</strong>
              <br />
              {info.musica || vazio}
            </div>
            <div>
              <strong>comidas favoritas</strong>
              <br />
              {comidas.length > 0 ? comidas.join(", ") : vazio}
            </div>
            <div>
              <strong>lista de desejos</strong>
              <br />
              {desejos.length > 0
                ? desejos.map((d, i) => (
                    <span key={i}>
                      {d}
                      <br />
                    </span>
                  ))
                : vazio}
            </div>
          </section>

          {!ehMinha && (
            <div className="porta__botoes">
              <button type="button" className="botao">
                deixar cartinha
              </button>
              <button type="button" className="botao-borda">
                indicar livro ou filme
              </button>
            </div>
          )}
        </div>
      </div>
    </Janela>
  );
}

export default Porta;