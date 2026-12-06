import Janela from "../components/Janela";
import { usuarios } from "../config/usuarios";
import type { Usuario } from "../config/usuarios";
import "../styles/sala.css";

interface SalaProps {
  eu: Usuario;
  irParaQuarto: () => void;
  irParaPorta: (usuarioId: string) => void;
  sair: () => void;
}

const diasDaSemana = ["D", "S", "T", "Q", "Q", "S", "S"];

function Sala({ eu, irParaQuarto, irParaPorta, sair }: SalaProps) {
  const hoje = new Date();
  const ano = hoje.getFullYear();
  const mes = hoje.getMonth();
  const vazios = new Date(ano, mes, 1).getDay();
  const totalDeDias = new Date(ano, mes + 1, 0).getDate();
  const nomeDoMes = hoje.toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });

  const amigas = usuarios.filter((u) => u.id !== eu.id);

  // Conteúdo de exemplo: será trocado pelos dados do banco.
  const notas = [
    { autora: eu.nome, texto: "[anotação de exemplo]", classe: "nota--janela" },
    { autora: amigas[0]?.nome ?? "", texto: "[anotação de exemplo]", classe: "nota--musgo" },
    { autora: amigas[1]?.nome ?? "", texto: "[anotação de exemplo]", classe: "nota--pessego" },
  ];

  return (
    <Janela
      titulo="cárites / sala"
      acoes={
        <>
          <button type="button" className="botao-borda" onClick={irParaQuarto}>
            meu quarto
          </button>
          {amigas.map((amiga) => (
            <button
              key={amiga.id}
              type="button"
              className="botao-borda"
              onClick={() => irParaPorta(amiga.id)}
            >
              porta da {amiga.nome}
            </button>
          ))}
          <button type="button" className="botao-borda" onClick={sair}>
            sair
          </button>
        </>
      }
    >
      <img
        className="capa capa--sala"
        src="/comodos/sala.jpg"
        alt="A sala da casa: sofá vermelho, lareira acesa e uma mesa redonda com chá"
      />

      <div className="janela__corpo">
        <h1>nossa sala</h1>

        <section className="cartao cartao--verde" aria-labelledby="mural">
          <h2 id="mural">mural</h2>
          <div className="sala__notas">
            {notas.map((nota) => (
              <article key={nota.autora} className={`nota ${nota.classe}`}>
                <p>{nota.texto}</p>
                <span className="texto-pequeno">— {nota.autora}</span>
              </article>
            ))}
            <button type="button" className="nota nota--nova">
              + nova anotação
            </button>
          </div>
        </section>

        <div className="sala__duas-colunas">
          <section className="cartao" aria-labelledby="calendario">
            <h2 id="calendario">calendário - {nomeDoMes}</h2>
            <div className="calendario">
              {diasDaSemana.map((dia, i) => (
                <span key={i} className="calendario__cabecalho">
                  {dia}
                </span>
              ))}
              {Array.from({ length: vazios }, (_, i) => (
                <span key={`v${i}`} />
              ))}
              {Array.from({ length: totalDeDias }, (_, i) => (
                <span
                  key={i}
                  className={
                    i + 1 === hoje.getDate()
                      ? "calendario__dia calendario__dia--hoje"
                      : "calendario__dia"
                  }
                >
                  {i + 1}
                </span>
              ))}
            </div>
            <p className="texto-pequeno">nenhum evento marcado ainda.</p>
            <button type="button" className="botao sala__botao">
              + novo evento
            </button>
          </section>

          <section className="cartao cartao--papel" aria-labelledby="recordacoes">
            <h2 id="recordacoes">livro de recordações</h2>
            <article className="recordacao">
              <h3>[título da recordação]</h3>
              <span className="texto-pequeno">[data] · por {eu.nome}</span>
              <div className="recordacao__foto">[ fotos ]</div>
              <p>[texto sobre o que aconteceu]</p>
            </article>
            <button type="button" className="botao sala__botao">
              + nova recordação
            </button>
          </section>
        </div>
      </div>
    </Janela>
  );
}

export default Sala;
