import Janela from "../components/Janela";
import type { Usuario } from "../config/usuarios";
import "../styles/porta.css";

interface PortaProps {
  dona: Usuario;
  ehMinha: boolean;
  voltar: () => void;
}

function Porta({ dona, ehMinha, voltar }: PortaProps) {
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
          <p className="cartao porta__status">status: [recadinho]</p>
        </div>

        <div className="porta__conteudo">
          <h1>porta da {dona.nome}</h1>
          <p className="porta__frase">"[frase de boas-vindas]"</p>

          {/* Conteúdo de exemplo: será trocado pelos dados do perfil. */}
          <section className="cartao cartao--verde" aria-labelledby="sobre">
            <h2 id="sobre">sobre mim</h2>
            <div>
              <strong>música do momento</strong>
              <br />
              [música - artista]
            </div>
            <div>
              <strong>comidas favoritas</strong>
              <br />
              [comida], [comida]
            </div>
            <div>
              <strong>lista de desejos</strong>
              <br />
              [desejo 1]
              <br />
              [desejo 2]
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
