export interface Usuario {
  id: string;
  nome: string;
  email: string;
  avatar: string;
  quarto: string;
}

// Os identificadores "nyx" e os e-mails são mantidos para não quebrar
// os perfis já cadastrados no Supabase. A identidade visual agora é Nick.
export const usuarios: Usuario[] = [
  {
    id: "lisa",
    nome: "Lisa",
    email: "isabellahector2@gmail.com",
    avatar: "/avatares/avatar_lisa.png",
    quarto: "/comodos/quarto_lisa.webp",
  },
  {
    id: "nyx",
    nome: "Nick",
    email: "nyxregina@gmail.com",
    avatar: "/avatares/avatar_nyx.png",
    quarto: "/comodos/quarto_nyx.webp",
  },
  {
    id: "moony",
    nome: "Moony",
    email: "stelaoliveira1313@gmail.com",
    avatar: "/avatares/avatar_moony.png",
    quarto: "/comodos/quarto_moony.webp",
  },
];
