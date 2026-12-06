
export interface Usuario {
  id: string;
  nome: string;
  email: string;
  avatar: string;
}

export const usuarios: Usuario[] = [
    {
    id: "lisa",
    nome: "Lisa",
    email: "isabellahector2@gmail.com",
    avatar: "/avatares/avatar_lisa.jpg"
    },

    {
    id: "nyx",
    nome: "Nyx",
    email: "nyxregina@gmail.com",
    avatar: "/avatares/avatar_nyx.jpg"
    },
    
    {
    id: "moony",
    nome: "Moony",
    email: "stelaoliveira1313@gmail.com",
    avatar: "/avatares/avatar_moony.jpg"
    },
];