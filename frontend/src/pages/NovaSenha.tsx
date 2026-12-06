import { useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "../lib/supabase";
import Janela from "../components/Janela";
import "../styles/login.css";

interface NovaSenhaProps {
  aoConcluir: () => void;
}

function NovaSenha({ aoConcluir }: NovaSenhaProps) {
  const [nova, setNova] = useState("");
  const [repete, setRepete] = useState("");
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    setErro("");

    if (nova.length < 6) {
      setErro("a chave precisa ter pelo menos 6 caracteres.");
      return;
    }

    if (nova !== repete) {
      setErro("as duas chaves não são iguais.");
      return;
    }

    setSalvando(true);

    const { error } = await supabase.auth.updateUser({ password: nova });

    if (error) {
      setErro("não foi possível salvar a chave nova. abra o link do e-mail de novo.");
      setSalvando(false);
      return;
    }

    aoConcluir();
  }

  return (
    <Janela titulo="cárites / chave" largura="estreita">
      <div className="login">
        <h1>chave nova</h1>
        <p>crie a sua nova chave de entrada.</p>

        <form className="login__form" onSubmit={salvar}>
          <label htmlFor="nova">nova chave</label>
          <input
            id="nova"
            type="password"
            className="campo"
            value={nova}
            onChange={(e) => setNova(e.target.value)}
            autoComplete="new-password"
          />

          <label htmlFor="repete">repita a nova chave</label>
          <input
            id="repete"
            type="password"
            className="campo"
            value={repete}
            onChange={(e) => setRepete(e.target.value)}
            autoComplete="new-password"
          />

          <button
            type="submit"
            className="botao"
            disabled={salvando || !nova || !repete}
          >
            {salvando ? "salvando..." : "salvar chave nova"}
          </button>
        </form>

        {erro && (
          <p role="alert" className="alerta">
            {erro}
          </p>
        )}
      </div>
    </Janela>
  );
}

export default NovaSenha;
