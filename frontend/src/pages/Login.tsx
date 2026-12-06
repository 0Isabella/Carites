
import { useState } from "react";
import { supabase } from "../lib/supabase";
import { usuarios } from "../config/usuarios";

function Login() {
  const [usuarioSelecionado, setUsuarioSelecionado] = useState(
    usuarios[0].id
  );
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);

  async function entrar() {
    setErro("");
    setCarregando(true);

    const usuario = usuarios.find(
      (u) => u.id === usuarioSelecionado
    );

    if (!usuario) {
      setErro("Selecione um perfil.");
      setCarregando(false);
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: usuario.email,
      password: senha,
    });

    if (error) {
      setErro("Não foi possível entrar. Confira sua senha.");
    }

    setCarregando(false);
  }

  return (
    <main>
      <h1>Cárites</h1>
      <p>Escolha seu cantinho para entrar</p>

      <div>
        {usuarios.map((usuario) => (
          <button
            key={usuario.id}
            type="button"
            onClick={() => setUsuarioSelecionado(usuario.id)}
            aria-pressed={usuarioSelecionado === usuario.id}
          >
            <img
              src={usuario.avatar}
              alt=""
              width="80"
              height="80"
            />
            <span>{usuario.nome}</span>
          </button>
        ))}
      </div>

      <div>
        <label htmlFor="senha">Sua chave</label>
        <input
          id="senha"
          type="password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          placeholder="Digite sua senha"
        />
      </div>

      {erro && <p role="alert">{erro}</p>}

      <button
        type="button"
        onClick={entrar}
        disabled={carregando || !senha}
      >
        {carregando ? "Entrando..." : "Entrar"}
      </button>
    </main>
  );
}

export default Login;
