import { useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "../lib/supabase";
import { usuarios } from "../config/usuarios";
import Janela from "../components/Janela";
import "../styles/login.css";

interface LoginProps {
  aviso?: string;
}

function Login({ aviso = "" }: LoginProps) {
  const [usuarioId, setUsuarioId] = useState<string | null>(null);
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [mensagem, setMensagem] = useState(aviso);
  const [carregando, setCarregando] = useState(false);

  const usuario = usuarios.find((u) => u.id === usuarioId);

  function escolher(id: string) {
    setUsuarioId(id);
    setSenha("");
    setErro("");
    setMensagem("");
  }

  async function entrar(evento: FormEvent) {
    evento.preventDefault();

    if (!usuario) {
      return;
    }

    setErro("");
    setMensagem("");
    setCarregando(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: usuario.email,
      password: senha,
    });

    if (error) {
      setErro("não foi possível entrar. confira sua chave.");
      setCarregando(false);
    }
  }

  async function esqueciAChave() {
    if (!usuario) {
      setErro("clique no seu avatar primeiro.");
      return;
    }

    setErro("");
    setCarregando(true);

    const { error } = await supabase.auth.resetPasswordForEmail(usuario.email, {
      redirectTo: window.location.origin,
    });

    setCarregando(false);

    if (error) {
      setErro("não foi possível enviar o link agora. tente de novo em alguns minutos.");
      return;
    }

    setMensagem(
      `mandamos um link para o e-mail da ${usuario.nome}. abra o link para criar uma chave nova.`,
    );
  }

  return (
    <Janela titulo="cárites / entrada" largura="estreita">
      <div className="login">
        <h1>Cárites</h1>
        <h2>quem está chegando?</h2>

        <div className="login__avatares">
          {usuarios.map((u) => (
            <button
              key={u.id}
              type="button"
              className="login__avatar"
              onClick={() => escolher(u.id)}
              aria-pressed={usuarioId === u.id}
            >
              <img
                src={u.avatar}
                alt=""
                width="64"
                height="64"
                className="avatar-redondo"
              />
              <span>{u.nome}</span>
            </button>
          ))}
        </div>

        <div className={`login__casa ${carregando ? "login__casa--abrindo" : ""}`}>
          <img
            src="/comodos/casa.jpg"
            alt="A casa do Cárites: uma cabana de pedra e madeira com porta dupla, cercada de plantas"
          />
          <span className="login__luz" aria-hidden="true" />
        </div>

        {usuario ? (
          <form className="login__form" onSubmit={entrar}>
            <label htmlFor="senha">oi, {usuario.nome}! qual é a sua chave?</label>
            <input
              id="senha"
              type="password"
              className="campo"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              autoComplete="current-password"
            />
            <button
              type="submit"
              className="botao"
              disabled={carregando || !senha}
            >
              {carregando ? "abrindo..." : "abrir a porta"}
            </button>
          </form>
        ) : (
          <p>clique no seu avatar</p>
        )}

        <button
          type="button"
          className="botao-link"
          onClick={esqueciAChave}
          disabled={carregando}
        >
          esqueceu a chave?
        </button>

        {erro && (
          <p role="alert" className="alerta">
            {erro}
          </p>
        )}
        {mensagem && (
          <p role="status" className="alerta">
            {mensagem}
          </p>
        )}
      </div>
    </Janela>
  );
}

export default Login;
