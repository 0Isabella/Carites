
import { useEffect, useState } from "react";
import Janela from "../components/Janela";
import { usuarios } from "../config/usuarios";
import type { Usuario } from "../config/usuarios";
import { supabase } from "../lib/supabase";
import "../styles/sala.css";

interface SalaProps {
  eu: Usuario;
  irParaQuarto: () => void;
  irParaPorta: (usuarioId: string) => void;
  sair: () => void;
}

interface Nota {
  id: string;
  autora_id: string;
  texto: string;
  criado_em: string;
  autora: string;
}

interface Evento {
  id: string;
  criadora_id: string;
  titulo: string;
  data: string;
  horario: string | null;
}


interface FotoRecordacao {
  id: string;
  caminho: string;
  url: string;
}

interface Recordacao {
  id: string;
  autora_id: string;
  titulo: string;
  texto: string;
  data: string;
  criado_em: string;
  autora: string;
  fotos: FotoRecordacao[];
}

const diasDaSemana = ["D", "S", "T", "Q", "Q", "S", "S"];

// toISOString() usa UTC: à noite no Brasil ela já devolveria "amanhã".
function dataLocalHoje() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function Sala({ eu, irParaQuarto, irParaPorta, sair }: SalaProps) {
  const hoje = new Date();

  const [mesExibido, setMesExibido] = useState(
    () => new Date(hoje.getFullYear(), hoje.getMonth(), 1)
  );

  const ano = mesExibido.getFullYear();
  const mes = mesExibido.getMonth();

  const vazios = new Date(ano, mes, 1).getDay();
  const totalDeDias = new Date(ano, mes + 1, 0).getDate();

  const nomeDoMes = mesExibido.toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });

  const amigas = usuarios.filter((u) => u.id !== eu.id);

  const [notas, setNotas] = useState<Nota[]>([]);
  const [texto, setTexto] = useState("");
  const [notaEmEdicao, setNotaEmEdicao] = useState<string | null>(null);
  const [carregandoNotas, setCarregandoNotas] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erroMural, setErroMural] = useState("");

  const [eventos, setEventos] = useState<Evento[]>([]);
  const [diaSelecionado, setDiaSelecionado] = useState(
    `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`
  );
  const [tituloEvento, setTituloEvento] = useState("");
  const [dataEvento, setDataEvento] = useState(diaSelecionado);
  const [horarioEvento, setHorarioEvento] = useState("");
  const [eventoEmEdicao, setEventoEmEdicao] = useState<string | null>(null);
  const [formularioEventoAberto, setFormularioEventoAberto] = useState(false);
  const [erroCalendario, setErroCalendario] = useState("");


  const [recordacoes, setRecordacoes] = useState<Recordacao[]>([]);
  const [usuarioAuthId, setUsuarioAuthId] = useState<string | null>(null);
  const [carregandoRecordacoes, setCarregandoRecordacoes] = useState(true);
  const [erroRecordacoes, setErroRecordacoes] = useState("");
  const [formularioRecordacaoAberto, setFormularioRecordacaoAberto] = useState(false);
  const [recordacaoEmEdicao, setRecordacaoEmEdicao] = useState<string | null>(null);
  const [tituloRecordacao, setTituloRecordacao] = useState("");
  const [textoRecordacao, setTextoRecordacao] = useState("");
  const [dataRecordacao, setDataRecordacao] = useState(
    dataLocalHoje()
  );
  const [fotosSelecionadas, setFotosSelecionadas] = useState<File[]>([]);
  const [salvandoRecordacao, setSalvandoRecordacao] = useState(false);

  async function carregarEventos() {
    const inicio = `${ano}-${String(mes + 1).padStart(2, "0")}-01`;
    const fim = `${ano}-${String(mes + 1).padStart(2, "0")}-${totalDeDias}`;

    const { data, error } = await supabase
      .from("eventos")
      .select("id, criadora_id, titulo, data, horario")
      .gte("data", inicio)
      .lte("data", fim)
      .order("data")
      .order("horario");

    if (error) {
      setErroCalendario("Não foi possível carregar os eventos.");
      console.error(error);
      return;
    }

    setEventos(data ?? []);
  }

  async function salvarEvento() {
  const tituloLimpo = tituloEvento.trim();

  if (!tituloLimpo || !dataEvento) {
    setErroCalendario("Preencha o título e a data.");
    return;
  }

  setErroCalendario("");

  if (eventoEmEdicao) {
    const { error } = await supabase
      .from("eventos")
      .update({
        titulo: tituloLimpo,
        data: dataEvento,
        horario: horarioEvento || null,
      })
      .eq("id", eventoEmEdicao);

    if (error) {
      setErroCalendario("Não foi possível editar o evento.");
      console.error(error);
      return;
    }
  } else {
    const { data: usuarioData } = await supabase.auth.getUser();

    if (!usuarioData.user) {
      setErroCalendario("Sua sessão expirou. Entre novamente.");
      return;
    }

    const { error } = await supabase.from("eventos").insert({
      criadora_id: usuarioData.user.id,
      titulo: tituloLimpo,
      data: dataEvento,
      horario: horarioEvento || null,
    });

    if (error) {
      setErroCalendario("Não foi possível criar o evento.");
      console.error(error);
      return;
    }
  }

  setFormularioEventoAberto(false);
  setEventoEmEdicao(null);
  setTituloEvento("");
  setHorarioEvento("");
  setDiaSelecionado(dataEvento);

  const novaData = new Date(`${dataEvento}T12:00:00`);
  setMesExibido(new Date(novaData.getFullYear(), novaData.getMonth(), 1));

  // O useEffect recarrega os eventos ao mudar de mês.
  if (novaData.getFullYear() === ano && novaData.getMonth() === mes) {
    await carregarEventos();
  }
}


async function carregarRecordacoes() {
    setCarregandoRecordacoes(true);
    setErroRecordacoes("");

    const { data: usuarioData } = await supabase.auth.getUser();
    setUsuarioAuthId(usuarioData.user?.id ?? null);

    const { data, error } = await supabase
      .from("recordacoes")
      .select("id, autora_id, titulo, texto, data, criado_em")
      .order("data", { ascending: false });

    if (error) {
      console.error(error);
      setErroRecordacoes("Não foi possível carregar as recordações.");
      setCarregandoRecordacoes(false);
      return;
    }

    const ids = [...new Set((data ?? []).map((item) => item.autora_id))];

    let perfis: { id: string; nome: string }[] = [];

    if (ids.length > 0) {
      const { data: dadosPerfis, error: erroPerfis } = await supabase
        .from("perfis")
        .select("id, nome")
        .in("id", ids);

      if (erroPerfis) {
        console.error(erroPerfis);
        setErroRecordacoes("Não foi possível carregar as autoras.");
        setCarregandoRecordacoes(false);
          return;
      }

      perfis = dadosPerfis ?? [];
    }

    const { data: fotos, error: erroFotos } = await supabase
      .from("recordacao_fotos")
      .select("id, recordacao_id, caminho");

    if (erroFotos) {
      console.error(erroFotos);
      setErroRecordacoes("Não foi possível carregar as fotos.");
      setCarregandoRecordacoes(false);
      return;
    }

    const caminhos = (fotos ?? []).map((foto) => foto.caminho);

    const urlsPorCaminho = new Map<string, string>();

    if (caminhos.length > 0) {
      const { data: urls, error: erroUrls } = await supabase.storage
        .from("recordacoes")
        .createSignedUrls(caminhos, 60 * 60);

      if (erroUrls) {
        console.error(erroUrls);
        setErroRecordacoes("Não foi possível abrir as fotos.");
        setCarregandoRecordacoes(false);
        return;
      }

      caminhos.forEach((caminho, index) => {
        const url = urls?.[index]?.signedUrl;
        if (url) urlsPorCaminho.set(caminho, url);
      });
    }

    const resultado: Recordacao[] = (data ?? []).map((item) => ({
      ...item,
      autora:
        perfis.find((perfil) => perfil.id === item.autora_id)?.nome ??
        "Alguém da casa",
      fotos: (fotos ?? [])
        .filter((foto) => foto.recordacao_id === item.id)
        .map((foto) => ({
          id: foto.id,
          caminho: foto.caminho,
          url: urlsPorCaminho.get(foto.caminho) ?? "",
        }))
        .filter((foto) => foto.url !== ""),
    }));

    setRecordacoes(resultado);
    setCarregandoRecordacoes(false);
  }

  useEffect(() => {
    carregarRecordacoes();
  }, []);

function editarEvento(evento: Evento) {
  setEventoEmEdicao(evento.id);
  setTituloEvento(evento.titulo);
  setDataEvento(evento.data);
  setHorarioEvento(evento.horario ?? "");
  setFormularioEventoAberto(true);
  setErroCalendario("");
}

async function excluirEvento(id: string) {
    if (!window.confirm("Quer mesmo excluir este evento?")) return;

    const { error } = await supabase
      .from("eventos")
      .delete()
      .eq("id", id);

    if (error) {
      setErroCalendario("Não foi possível excluir o evento.");
      console.error(error);
      return;
    }

    await carregarEventos();
  }

  function abrirNovoEvento() {
    setEventoEmEdicao(null);
    setTituloEvento("");
    setDataEvento(diaSelecionado);
    setHorarioEvento("");
    setErroCalendario("");
    setFormularioEventoAberto(true);
  }

  useEffect(() => {
    carregarEventos();
  }, [ano, mes]);

  async function carregarNotas() {
    setCarregandoNotas(true);
    setErroMural("");

    const { data, error } = await supabase
      .from("anotacoes_mural")
      .select("id, autora_id, texto, criado_em")
      .order("criado_em", { ascending: false });

    if (error) {
      setErroMural("Não foi possível carregar o mural.");
      setCarregandoNotas(false);
      console.error(error);
      return;
    }

    const idsAutoras = [...new Set(data.map((nota) => nota.autora_id))];

    let perfis: { id: string; nome: string }[] = [];

    if (idsAutoras.length > 0) {
      const { data: dadosPerfis, error: erroPerfis } = await supabase
        .from("perfis")
        .select("id, nome")
        .in("id", idsAutoras);

      if (erroPerfis) {
        setErroMural("Não foi possível carregar as autoras das anotações.");
        setCarregandoNotas(false);
        console.error(erroPerfis);
        return;
      }

      perfis = dadosPerfis ?? [];
    }

    const notasFormatadas = data.map((nota) => ({
      ...nota,
      autora:
        perfis.find((perfil) => perfil.id === nota.autora_id)?.nome ??
        "Alguém da casa",
    }));

    setNotas(notasFormatadas);
    setCarregandoNotas(false);
  }

  useEffect(() => {
    carregarNotas();
  }, []);

  async function salvarNota() {
    const textoLimpo = texto.trim();

    if (!textoLimpo) {
      setErroMural("Escreva alguma coisa antes de salvar.");
      return;
    }

    setSalvando(true);
    setErroMural("");

    if (notaEmEdicao) {
      const { error } = await supabase
        .from("anotacoes_mural")
        .update({ texto: textoLimpo })
        .eq("id", notaEmEdicao);

      if (error) {
        setErroMural("Não foi possível editar a anotação.");
        console.error(error);
        setSalvando(false);
        return;
      }
    } else {
      const { data } = await supabase.auth.getUser();

      if (!data.user) {
        setErroMural("Sua sessão não foi encontrada. Entre novamente.");
        setSalvando(false);
        return;
      }

      const { error } = await supabase.from("anotacoes_mural").insert({
        autora_id: data.user.id,
        texto: textoLimpo,
      });

      if (error) {
        setErroMural("Não foi possível publicar a anotação.");
        console.error(error);
        setSalvando(false);
        return;
      }
    }

    setTexto("");
    setNotaEmEdicao(null);
    await carregarNotas();
    setSalvando(false);
  }


async function salvarRecordacao() {
    const tituloLimpo = tituloRecordacao.trim();
    const textoLimpo = textoRecordacao.trim();

    if (!tituloLimpo || !textoLimpo || !dataRecordacao) {
      setErroRecordacoes("Preencha o título, o texto e a data.");
      return;
    }

    setSalvandoRecordacao(true);
    setErroRecordacoes("");

    const { data: usuarioData } = await supabase.auth.getUser();
    const usuarioId = usuarioData.user?.id;

    if (!usuarioId) {
      setErroRecordacoes("Sua sessão não foi encontrada.");
      setSalvandoRecordacao(false);
      return;
    }

    let idRecordacao = recordacaoEmEdicao;

    if (recordacaoEmEdicao) {
      const { error } = await supabase
        .from("recordacoes")
        .update({
          titulo: tituloLimpo,
          texto: textoLimpo,
          data: dataRecordacao,
        })
        .eq("id", recordacaoEmEdicao);

      if (error) {
        console.error(error);
        setErroRecordacoes("Não foi possível editar a recordação.");
        setSalvandoRecordacao(false);
        return;
      }
    } else {
      const { data, error } = await supabase
        .from("recordacoes")
        .insert({
          autora_id: usuarioId,
          titulo: tituloLimpo,
          texto: textoLimpo,
          data: dataRecordacao,
        })
        .select("id")
        .single();

      if (error || !data) {
        console.error(error);
        setErroRecordacoes("Não foi possível criar a recordação.");
        setSalvandoRecordacao(false);
        return;
      }

      idRecordacao = data.id;
    }

    if (!idRecordacao) {
      setErroRecordacoes("Não foi possível identificar a recordação.");
      setSalvandoRecordacao(false);
      return;
    }

    const caminhosEnviados: string[] = [];

    for (const foto of fotosSelecionadas) {
      if (!foto.type.startsWith("image/")) {
        setErroRecordacoes("Selecione somente arquivos de imagem.");
        continue;
      }

      // O Storage recusa chaves com acento/espaço; usa só a extensão do original.
      const extensao = (foto.name.split(".").pop() ?? "jpg")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "") || "jpg";
      const caminho =
        `${usuarioId}/${idRecordacao}/${crypto.randomUUID()}.${extensao}`;

      const { error: erroUpload } = await supabase.storage
        .from("recordacoes")
        .upload(caminho, foto);

      if (erroUpload) {
        console.error(erroUpload);
        setErroRecordacoes("A recordação foi salva, mas uma foto não pôde ser enviada.");
        continue;
      }

      caminhosEnviados.push(caminho);
    }

    if (caminhosEnviados.length > 0) {
      const { error } = await supabase.from("recordacao_fotos").insert(
        caminhosEnviados.map((caminho) => ({
          recordacao_id: idRecordacao,
          caminho,
        }))
      );

      if (error) {
        console.error(error);
        setErroRecordacoes("As fotos foram enviadas, mas não puderam ser vinculadas à recordação.");
      }
    }

    setTituloRecordacao("");
    setTextoRecordacao("");
    setDataRecordacao(dataLocalHoje());
    setFotosSelecionadas([]);
    setRecordacaoEmEdicao(null);
    setFormularioRecordacaoAberto(false);

    await carregarRecordacoes();
    setSalvandoRecordacao(false);
  }


  function editarNota(nota: Nota) {
    setNotaEmEdicao(nota.id);
    setTexto(nota.texto);
    setErroMural("");
  }

  async function excluirNota(id: string) {
    if (!window.confirm("Quer mesmo apagar esta anotação?")) {
      return;
    }

    const { error } = await supabase
      .from("anotacoes_mural")
      .delete()
      .eq("id", id);

    if (error) {
      setErroMural("Não foi possível excluir a anotação.");
      console.error(error);
      return;
    }

    if (notaEmEdicao === id) {
      setNotaEmEdicao(null);
      setTexto("");
    }

    await carregarNotas();
  }

  
function editarRecordacao(recordacao: Recordacao) {
    setRecordacaoEmEdicao(recordacao.id);
    setTituloRecordacao(recordacao.titulo);
    setTextoRecordacao(recordacao.texto);
    setDataRecordacao(recordacao.data);
    setFotosSelecionadas([]);
    setErroRecordacoes("");
    setFormularioRecordacaoAberto(true);
  }

  async function excluirRecordacao(recordacao: Recordacao) {
    if (!window.confirm("Quer mesmo apagar esta recordação e suas fotos?")) {
      return;
    }

    setErroRecordacoes("");

    const caminhos = recordacao.fotos.map((foto) => foto.caminho);

    if (caminhos.length > 0) {
      const { error: erroStorage } = await supabase.storage
        .from("recordacoes")
        .remove(caminhos);

      if (erroStorage) {
        console.error(erroStorage);
        setErroRecordacoes("Não foi possível excluir as fotos.");
        return;
      }

      const { error: erroFotos } = await supabase
        .from("recordacao_fotos")
        .delete()
        .eq("recordacao_id", recordacao.id);

      if (erroFotos) {
        console.error(erroFotos);
        setErroRecordacoes("Não foi possível remover os registros das fotos.");
        return;
      }
    }

    const { error } = await supabase
      .from("recordacoes")
      .delete()
      .eq("id", recordacao.id);

    if (error) {
      console.error(error);
      setErroRecordacoes("Não foi possível excluir a recordação.");
      return;
    }

    await carregarRecordacoes();
  }

  function abrirNovaRecordacao() {
    setRecordacaoEmEdicao(null);
    setTituloRecordacao("");
    setTextoRecordacao("");
    setDataRecordacao(dataLocalHoje());
    setFotosSelecionadas([]);
    setErroRecordacoes("");
    setFormularioRecordacaoAberto(true);
  }


  function cancelarEdicao() {
    setNotaEmEdicao(null);
    setTexto("");
    setErroMural("");
  }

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
            {carregandoNotas ? (
              <p>carregando os bilhetinhos...</p>
            ) : notas.length === 0 ? (
              <p>o mural ainda está vazio. deixe o primeiro bilhetinho!</p>
            ) : (
              notas.map((nota, index) => (
                <article
                  key={nota.id}
                  className={`nota ${
                    ["nota--janela", "nota--musgo", "nota--pessego"][
                      index % 3
                    ]
                  }`}
                >
                  <p>{nota.texto}</p>

                  <div className="nota__rodape">
                    <span className="texto-pequeno">
                      — {nota.autora}
                    </span>

                    <div className="nota__acoes">
                      <button
                        type="button"
                        onClick={() => editarNota(nota)}
                      >
                        editar
                      </button>

                      <button
                        type="button"
                        onClick={() => excluirNota(nota.id)}
                      >
                        excluir
                      </button>
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>

          <form
            className="mural__formulario"
            onSubmit={(e) => {
              e.preventDefault();
              salvarNota();
            }}
          >
            <label htmlFor="texto-nota">
              {notaEmEdicao ? "editar bilhetinho" : "escrever um bilhetinho"}
            </label>

            <textarea
              id="texto-nota"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="deixe uma mensagem para a casa..."
              maxLength={500}
              rows={3}
            />

            <div className="mural__botoes">
              <button
                type="submit"
                className="botao"
                disabled={salvando || !texto.trim()}
              >
                {salvando
                  ? "salvando..."
                  : notaEmEdicao
                    ? "salvar edição"
                    : "+ publicar bilhetinho"}
              </button>

              {notaEmEdicao && (
                <button
                  type="button"
                  className="botao-borda"
                  onClick={cancelarEdicao}
                >
                  cancelar
                </button>
              )}
            </div>

            {erroMural && <p role="alert">{erroMural}</p>}
          </form>
        </section>

        <div className="sala__duas-colunas">
          
<section className="cartao cartao--calendario" aria-labelledby="calendario">
  <div className="calendario__topo">
    <h2 id="calendario">calendário</h2>

    <div className="calendario__navegacao">
      <button
        type="button"
        onClick={() =>
          setMesExibido(new Date(ano, mes - 1, 1))
        }
        aria-label="Mês anterior"
      >
        ←
      </button>

      <span>{nomeDoMes}</span>

      <button
        type="button"
        onClick={() =>
          setMesExibido(new Date(ano, mes + 1, 1))
        }
        aria-label="Próximo mês"
      >
        →
      </button>
    </div>
  </div>

  <div className="calendario">
    {diasDaSemana.map((dia, i) => (
      <span key={i} className="calendario__cabecalho">
        {dia}
      </span>
    ))}

    {Array.from({ length: vazios }, (_, i) => (
      <span key={`v${i}`} />
    ))}

    {Array.from({ length: totalDeDias }, (_, i) => {
      const numeroDia = i + 1;
      const dataCompleta =
        `${ano}-${String(mes + 1).padStart(2, "0")}-${String(numeroDia).padStart(2, "0")}`;

      const temEvento = eventos.some(
        (evento) => evento.data === dataCompleta
      );

      const ehHoje =
        numeroDia === hoje.getDate() &&
        mes === hoje.getMonth() &&
        ano === hoje.getFullYear();

      return (
        <button
          key={numeroDia}
          type="button"
          className={[
            "calendario__dia",
            ehHoje ? "calendario__dia--hoje" : "",
            diaSelecionado === dataCompleta
              ? "calendario__dia--selecionado"
              : "",
            temEvento ? "calendario__dia--evento" : "",
          ].join(" ")}
          onClick={() => setDiaSelecionado(dataCompleta)}
        >
          {numeroDia}
          {temEvento && <span className="calendario__indicador" />}
        </button>
      );
    })}
  </div>

  <div className="calendario__eventos">
    <h3>
      eventos de{" "}
      {new Date(`${diaSelecionado}T12:00:00`).toLocaleDateString("pt-BR")}
    </h3>

    {eventos
      .filter((evento) => evento.data === diaSelecionado)
      .map((evento) => (
        <article key={evento.id} className="evento">
          <div>
            <strong>{evento.titulo}</strong>
            <p className="texto-pequeno">
              {evento.horario
                ? evento.horario.slice(0, 5)
                : "horário não definido"}
            </p>
          </div>

          <div className="evento__acoes">
            <button type="button" onClick={() => editarEvento(evento)}>
              editar
            </button>
            <button
              type="button"
              onClick={() => excluirEvento(evento.id)}
            >
              excluir
            </button>
          </div>
        </article>
      ))}

    {eventos.filter((evento) => evento.data === diaSelecionado).length === 0 && (
      <p className="texto-pequeno">nenhum evento neste dia.</p>
    )}
  </div>

  {formularioEventoAberto && (
    <form
      className="calendario__formulario"
      onSubmit={(e) => {
        e.preventDefault();
        salvarEvento();
      }}
    >
      <h3>{eventoEmEdicao ? "editar evento" : "novo evento"}</h3>

      <label htmlFor="titulo-evento">título</label>
      <input
          id="titulo-evento"
          value={tituloEvento}
          onChange={(e) => setTituloEvento(e.target.value)}
          maxLength={100}
          required
        />

        <label htmlFor="data-evento">data</label>
        <input
          id="data-evento"
          type="date"
          value={dataEvento}
          onChange={(e) => setDataEvento(e.target.value)}
          required
        />

        <label htmlFor="horario-evento">horário (opcional)</label>
        <input
          id="horario-evento"
          type="time"
          value={horarioEvento}
          onChange={(e) => setHorarioEvento(e.target.value)}
        />

        <div className="calendario__botoes">
          <button type="submit" className="botao">
            salvar evento
          </button>

          <button
            type="button"
            className="botao-borda"
            onClick={() => {
              setFormularioEventoAberto(false);
              setEventoEmEdicao(null);
            }}
          >
            cancelar
          </button>
        </div>
      </form>
    )}

    {erroCalendario && <p role="alert">{erroCalendario}</p>}

    {!formularioEventoAberto && (
      <button
        type="button"
        className="botao sala__botao"
        onClick={abrirNovoEvento}
      >
        + novo evento
      </button>
    )}
  </section>

         
  <section className="cartao cartao--papel" aria-labelledby="recordacoes">
    <h2 id="recordacoes">livro de recordações</h2>
      {carregandoRecordacoes ? (
        <p>folheando nossas lembranças...</p>
      ) : recordacoes.length === 0 ? (
        <p>ainda não temos recordações. vamos guardar a primeira?</p>
      ) : (
        <div className="recordacoes__lista">
          {recordacoes.map((recordacao) => (
            <article key={recordacao.id} className="recordacao">
              <h3>{recordacao.titulo}</h3>

              <span className="texto-pequeno">
                {new Date(`${recordacao.data}T12:00:00`).toLocaleDateString("pt-BR")}
                {" · "}por {recordacao.autora}
              </span>

              <p>{recordacao.texto}</p>

              {recordacao.fotos.length > 0 && (
                <div className="recordacao__fotos">
                  {recordacao.fotos.map((foto) => (
                    <a
                      key={foto.id}
                      href={foto.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <img src={foto.url} alt={`Foto da recordação: ${recordacao.titulo}`} />
                    </a>
                  ))}
                </div>
              )}

              {recordacao.autora_id === usuarioAuthId && (
                <div className="recordacao__acoes">
                  <button
                    type="button"
                    onClick={() => editarRecordacao(recordacao)}
                  >
                    editar
                  </button>

                  <button
                    type="button"
                    onClick={() => excluirRecordacao(recordacao)}
                  >
                    excluir
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {formularioRecordacaoAberto && (
        <form
          className="recordacao__formulario"
          onSubmit={(e) => {
            e.preventDefault();
            salvarRecordacao();
          }}
        >
          <h3>{recordacaoEmEdicao ? "editar recordação" : "nova recordação"}</h3>

          <label htmlFor="titulo-recordacao">título</label>
          <input
            id="titulo-recordacao"
            value={tituloRecordacao}
            onChange={(e) => setTituloRecordacao(e.target.value)}
            maxLength={100}
            required
          />

          <label htmlFor="data-recordacao">data</label>
          <input
            id="data-recordacao"
            type="date"
            value={dataRecordacao}
            onChange={(e) => setDataRecordacao(e.target.value)}
            required
          />

          <label htmlFor="texto-recordacao">o que aconteceu?</label>
          <textarea
            id="texto-recordacao"
            value={textoRecordacao}
            onChange={(e) => setTextoRecordacao(e.target.value)}
            rows={4}
            required
          />

          <label htmlFor="fotos-recordacao">fotos (opcional)</label>
          <input
            id="fotos-recordacao"
            type="file"
            accept="image/*"
            multiple
            onChange={(e) =>
              setFotosSelecionadas(Array.from(e.target.files ?? []))
            }
          />

          {fotosSelecionadas.length > 0 && (
            <p className="texto-pequeno">
              {fotosSelecionadas.length} foto(s) selecionada(s)
            </p>
          )}

          <div className="recordacao__botoes">
            <button
              type="submit"
              className="botao"
              disabled={salvandoRecordacao}
            >
              {salvandoRecordacao ? "salvando..." : "guardar recordação"}
            </button>

            <button
              type="button"
              className="botao-borda"
              onClick={() => {
                setFormularioRecordacaoAberto(false);
                setRecordacaoEmEdicao(null);
                setErroRecordacoes("");
              }}
            >
              cancelar
            </button>
          </div>
        </form>
      )}

      {erroRecordacoes && <p role="alert">{erroRecordacoes}</p>}

      {!formularioRecordacaoAberto && (
        <button
          type="button"
          className="botao sala__botao"
          onClick={abrirNovaRecordacao}
        >
          + nova recordação
        </button>
      )}
          </section>
        </div>
      </div>
    </Janela>
  );
}

export default Sala;
