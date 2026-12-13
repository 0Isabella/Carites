import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "../lib/supabase";
import { usuarios } from "../config/usuarios";
import PalcoRolavel from "../components/PalcoRolavel";
import { useMovel } from "../lib/useMovel";
import "../styles/lisa-room.css";
import "../styles/login.css";

interface LoginProps {
  aviso?: string;
}

/** A casa é quadrada (736 × 736); as outras cenas são mais largas. */
const IMAGEM_CASA = "/comodos/casa.jpg";
const PROPORCAO_CASA = 1;

/** Onde fica a porta na imagem, em fração da largura/altura. */
const PORTA = { x: 0.35, y: 0.4, w: 0.19, h: 0.21 };
const pct = (n: number) => `${n * 100}%`;

function Login({ aviso = "" }: LoginProps) {
  const movel = useMovel();
  const [aberto, setAberto] = useState(Boolean(aviso));
  const [usuarioId, setUsuarioId] = useState<string | null>(null);
  const [senha, setSenha] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [erro, setErro] = useState("");
  const [mensagem, setMensagem] = useState(aviso);
  const [carregando, setCarregando] = useState(false);
  const [proporcao, setProporcao] = useState(PROPORCAO_CASA);

  const campoSenha = useRef<HTMLInputElement>(null);
  const botaoFechar = useRef<HTMLButtonElement>(null);
  const botaoPorta = useRef<HTMLButtonElement>(null);

  const usuario = usuarios.find((u) => u.id === usuarioId);

  // foco no painel ao abrir; Esc fecha e devolve o foco para a porta
  useEffect(() => {
    if (!aberto) return;
    botaoFechar.current?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !carregando) fechar();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, carregando]);

  function fechar() {
    setAberto(false);
    botaoPorta.current?.focus();
  }

  function escolher(id: string) {
    setUsuarioId(id);
    setSenha("");
    setVerSenha(false);
    setErro("");
    setMensagem("");
    // o campo só existe depois da escolha
    window.setTimeout(() => campoSenha.current?.focus(), 0);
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
      redirectTo: `${window.location.origin}/`,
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
    <main className={`lr-tela lg-tela tema-casa ${movel ? "lr-tela--movel" : ""}`} aria-label="Entrada da casa">
      <img className="lr-borrao" src={IMAGEM_CASA} alt="" aria-hidden="true" />

      <PalcoRolavel movel={movel} proporcao={proporcao} foco={PORTA.x + PORTA.w / 2}>
      <div
        className={`lr-quarto lg-casa ${carregando ? "lg-casa--abrindo" : ""}`}
        style={{ ["--proporcao" as string]: proporcao }}
      >
        <img
          className="lr-fundo"
          src={IMAGEM_CASA}
          alt="A casa do Cárites: uma cabana de pedra e madeira com porta dupla, cercada de plantas"
          draggable={false}
          onLoad={(e) => {
            const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
            if (w && h) setProporcao(w / h);
          }}
        />

        <span
          className="lg-luz"
          aria-hidden="true"
          style={{
            left: pct(PORTA.x),
            top: pct(PORTA.y),
            width: pct(PORTA.w),
            height: pct(PORTA.h),
          }}
        />

        <button
          ref={botaoPorta}
          type="button"
          className="lr-objeto lg-porta"
          aria-label="bater na porta"
          onClick={() => setAberto(true)}
          style={{
            left: pct(PORTA.x),
            top: pct(PORTA.y),
            width: pct(PORTA.w),
            height: pct(PORTA.h),
          }}
        >
          <span className="lr-rotulo">bater na porta</span>
        </button>

        <div className="lr-titulo">
          <h1>Cárites</h1>
          <p>toque na porta para entrar</p>
        </div>
      </div>
      </PalcoRolavel>

      {movel && <p className="lg-dica-movel">toque na porta para entrar</p>}

      {aberto && (
        <div
          className="lr-modal-fundo"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !carregando) fechar();
          }}
        >
          <section
            className="lr-painel lg-painel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="lg-titulo-painel"
          >
            <header className="lr-painel__topo">
              <h2 id="lg-titulo-painel">quem está chegando?</h2>
              <button
                ref={botaoFechar}
                type="button"
                className="lr-btn lr-fechar"
                onClick={fechar}
                disabled={carregando}
                aria-label="Fechar janela"
              >
                ×
              </button>
            </header>

            <div className="lr-painel__conteudo">
              <div className="lg-avatares">
                {usuarios.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    className="lg-avatar"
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

              {usuario ? (
                <form className="lr-form" onSubmit={entrar}>
                  <label htmlFor="senha">oi, {usuario.nome}! qual é a sua chave?</label>
                  <div className="lg-senha">
                    <input
                      ref={campoSenha}
                      id="senha"
                      type={verSenha ? "text" : "password"}
                      className="lr-campo lg-senha__campo"
                      value={senha}
                      onChange={(e) => setSenha(e.target.value)}
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      className="lg-senha__ver"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setVerSenha((v) => !v)}
                      aria-pressed={verSenha}
                      aria-label={verSenha ? "esconder a chave" : "mostrar a chave"}
                      title={verSenha ? "esconder a chave" : "mostrar a chave"}
                    >
                      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
                        <circle cx="12" cy="12" r="3" />
                        {verSenha && <path d="M4 20L20 4" />}
                      </svg>
                    </button>
                  </div>
                  <button
                    type="submit"
                    className="lr-btn lr-btn--ativo"
                    disabled={carregando || !senha}
                  >
                    {carregando ? "abrindo..." : "abrir a porta"}
                  </button>
                </form>
              ) : (
                <p className="lr-ajuda">clique no seu avatar</p>
              )}

              <button
                type="button"
                className="lr-link-btn"
                onClick={esqueciAChave}
                disabled={carregando}
              >
                esqueceu a chave?
              </button>

              {erro && (
                <p role="alert" className="lr-erro">
                  {erro}
                </p>
              )}
              {mensagem && (
                <p role="status" className="lr-ajuda">
                  {mensagem}
                </p>
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

export default Login;
