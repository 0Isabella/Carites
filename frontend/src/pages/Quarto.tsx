import { useState } from "react";
import Janela from "../components/Janela";
import type { Usuario } from "../config/usuarios";
import "../styles/quarto.css";

interface QuartoProps {
  eu: Usuario;
  irParaSala: () => void;
  irParaPorta: () => void;
  sair: () => void;
}

interface Tarefa {
  id: number;
  titulo: string;
  feita: boolean;
}

const statusDisponiveis = ["estudando", "com saudade", "quero fofocar"];
const abasDoCorreio = ["recebidas", "favoritas", "enviadas"];
const inicioDaSemana = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

function Quarto({ eu, irParaSala, irParaPorta, sair }: QuartoProps) {
  // Conteúdo de exemplo guardado só na tela: será ligado ao banco depois.
  const [status, setStatus] = useState(statusDisponiveis[0]);
  const [aba, setAba] = useState(abasDoCorreio[0]);
  const [cartaAberta, setCartaAberta] = useState(false);
  const [semana, setSemana] = useState(0);
  const [tarefas, setTarefas] = useState<Tarefa[]>([
    { id: 1, titulo: "[tarefa 1]", feita: false },
    { id: 2, titulo: "[tarefa 2]", feita: false },
    { id: 3, titulo: "[tarefa 3]", feita: true },
  ]);

  function alternarTarefa(id: number) {
    setTarefas((atuais) =>
      atuais.map((t) => (t.id === id ? { ...t, feita: !t.feita } : t)),
    );
  }

  const hoje = new Date();
  const domingo = new Date(hoje);
  domingo.setDate(hoje.getDate() - hoje.getDay() + semana * 7);

  const dias = Array.from({ length: 7 }, (_, i) => {
    const dia = new Date(domingo);
    dia.setDate(domingo.getDate() + i);
    return dia;
  });

  const mesmoDia = (a: Date, b: Date) => a.toDateString() === b.toDateString();

  return (
    <Janela
      titulo="cárites / meu quarto"
      acoes={
        <>
          <button type="button" className="botao-borda" onClick={irParaSala}>
            ir para a sala
          </button>
          <button type="button" className="botao-borda" onClick={irParaPorta}>
            ver minha porta
          </button>
          <button type="button" className="botao-borda" onClick={sair}>
            sair
          </button>
        </>
      }
    >
      <img
        className="capa capa--quarto"
        src={eu.quarto}
        alt={`O quarto da ${eu.nome}`}
      />

      <div className="janela__corpo">
        <div className="quarto__titulo">
          <h1>quarto da {eu.nome}</h1>
          <p>"[uma frase que você goste]"</p>
        </div>

        <div className="quarto__layout">
          <aside className="quarto__lateral">
            <img
              src={eu.avatar}
              alt=""
              width="220"
              height="220"
              className="avatar-redondo quarto__avatar"
            />

            <section className="cartao" aria-labelledby="status">
              <h2 id="status">status</h2>
              <div className="quarto__chips">
                {statusDisponiveis.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="chip"
                    aria-pressed={status === s}
                    onClick={() => setStatus(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </section>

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
          </aside>

          <div className="quarto__principal">
            <section className="cartao" aria-labelledby="correio">
              <h2 id="correio" className="cartao__barra">
                caixa de correio
              </h2>
              <div className="quarto__chips">
                {abasDoCorreio.map((a) => (
                  <button
                    key={a}
                    type="button"
                    className="chip"
                    aria-pressed={aba === a}
                    onClick={() => setAba(a)}
                  >
                    {a}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="envelope"
                aria-expanded={cartaAberta}
                onClick={() => setCartaAberta(!cartaAberta)}
              >
                {cartaAberta ? (
                  <>
                    <span className="envelope__carta">"[texto da cartinha]"</span>
                    <span>com carinho, [amiga] (clique para fechar)</span>
                  </>
                ) : (
                  <>
                    <svg
                      aria-hidden="true"
                      width="64"
                      height="44"
                      viewBox="0 0 64 44"
                      fill="none"
                      stroke="#3f6a48"
                      strokeWidth="2.5"
                    >
                      <rect x="2" y="2" width="60" height="40" rx="4" />
                      <path d="M3 4l29 22L61 4" />
                    </svg>
                    <span>de [amiga] - clique para abrir</span>
                  </>
                )}
              </button>
              <button type="button" className="botao quarto__botao">
                + escrever cartinha
              </button>
            </section>

            <section className="cartao" aria-labelledby="todo">
              <h2 id="todo">to-do list</h2>
              <ul className="tarefas">
                {tarefas.map((t) => (
                  <li key={t.id} className="tarefa">
                    <label className="tarefa__titulo">
                      <input
                        type="checkbox"
                        checked={t.feita}
                        onChange={() => alternarTarefa(t.id)}
                      />
                      <span className={t.feita ? "tarefa__feita" : ""}>
                        {t.titulo}
                      </span>
                    </label>
                    <span className="texto-pequeno">[prazo]</span>
                    <button type="button" className="botao-link">
                      editar
                    </button>
                    <button type="button" className="botao-link">
                      excluir
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" className="botao-link quarto__botao">
                + nova tarefa
              </button>
            </section>

            <div className="quarto__duas-colunas">
              <section className="cartao" aria-labelledby="planner">
                <h2 id="planner">planner</h2>
                <div className="planner__navegacao">
                  <button
                    type="button"
                    className="botao-borda"
                    aria-label="semana anterior"
                    onClick={() => setSemana(semana - 1)}
                  >
                    &lt;
                  </button>
                  <span className="texto-pequeno">
                    {dias[0].toLocaleDateString("pt-BR", {
                      day: "numeric",
                      month: "short",
                    })}{" "}
                    a{" "}
                    {dias[6].toLocaleDateString("pt-BR", {
                      day: "numeric",
                      month: "short",
                    })}
                  </span>
                  <button
                    type="button"
                    className="botao-borda"
                    aria-label="próxima semana"
                    onClick={() => setSemana(semana + 1)}
                  >
                    &gt;
                  </button>
                </div>
                <div className="planner__dias">
                  {dias.map((dia, i) => (
                    <div
                      key={i}
                      className={
                        mesmoDia(dia, hoje)
                          ? "planner__dia planner__dia--hoje"
                          : "planner__dia"
                      }
                    >
                      <span className="texto-pequeno">{inicioDaSemana[i]}</span>
                      <strong>{dia.getDate()}</strong>
                    </div>
                  ))}
                </div>
                <p className="texto-pequeno">não esquecer: [anotação]</p>
              </section>

              <section className="cartao cartao--papel" aria-labelledby="notas">
                <h2 id="notas">bloco de notas</h2>
                <label htmlFor="nota" className="texto-pequeno">
                  anotação pessoal
                </label>
                <textarea id="nota" rows={5} className="campo quarto__notas" />
              </section>
            </div>

            <section className="cartao" aria-labelledby="midia">
              <h2 id="midia">diário de mídia</h2>
              <div className="midias">
                {["livro", "filme", "série"].map((tipo) => (
                  <div key={tipo} className="midia">
                    <span>{tipo}</span>
                    <strong>[título]</strong>
                  </div>
                ))}
                <button type="button" className="midia midia--nova">
                  + registrar
                </button>
              </div>
              <div className="indicacao">
                <span>[amiga] recomendou: [filme ou livro]</span>
                <button type="button" className="botao">
                  adicionar ao diário
                </button>
                <button type="button" className="botao-borda">
                  ignorar
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </Janela>
  );
}

export default Quarto;
