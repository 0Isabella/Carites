import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import Login from "./pages/Login";

function App() {
  const [carregando, setCarregando] = useState(true);
  const [autenticada, setAutenticada] = useState(false);

  useEffect(() => {
    async function verificarSessao() {
      const { data, error } = await supabase.auth.getSession();

      if (!error) {
        setAutenticada(!!data.session);
      }

      setCarregando(false);
    }

    verificarSessao();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setAutenticada(!!session);
      setCarregando(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  async function sair() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Erro ao sair:", error.message);
    }
  }

  if (carregando) {
    return <p>Preparando o Cárites...</p>;
  }

  if (!autenticada) {
    return <Login />;
  }

  return (
    <main>
      <h1>Cárites</h1>
      <h2>Bem-vinda à sala compartilhada!</h2>

      <p>Você está conectada.</p>

      <button onClick={sair}>
        Sair
      </button>
    </main>
  );
}

export default App;
