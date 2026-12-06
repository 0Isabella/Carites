# Cárites - Documento de Requisitos

## 1. Introdução

### 1.1 Objetivo

O projeto consiste no desenvolvimento de uma aplicação web privada, destinada a um grupo de três amigas, com o objetivo de oferecer um espaço digital compartilhado e individual para comunicação, organização pessoal e registro de memórias.

A aplicação busca reunir funcionalidades de convivência, planejamento e personalização em um único ambiente, permitindo que os usuários compartilhem momentos, organizem compromissos e mantenham registros pessoais.

### 1.2 Escopo

O sistema contará com uma sala compartilhada, três quartos individuais e funcionalidades de interação entre os usuários.

A sala compartilhada permitirá o acesso a recursos coletivos, como mural de anotações, calendário e livro de recordações.

Cada usuário terá um quarto privado, com ferramentas pessoais de organização, informações próprias e uma caixa de correio para receber cartinhas das outras participantes.

Também serão disponibilizados recursos de interação, como indicações de livros e filmes, recadinhos e uma versão pública dos quartos individuais.

### 1.3 Público-alvo

A aplicação será destinada exclusivamente a três usuários previamente autorizadas, cada um com sua própria conta de acesso.

## 2. Estrutura e navegação

### 2.1 Telas da aplicação

A aplicação contará com cinco telas principais:

1.  **Entrada (login):** tela inicial para identificação e acesso dos usuários.
2.  **Sala de estar:** ambiente coletivo e ponto inicial de navegação após o login.
3.  **Quarto privado:** espaço individual de cada usuário.
4.  **Porta de visita:** versão pública e limitada de cada quarto.
5.  **Trocar senha:** tela para cadastrar uma nova senha, acessada pela entrada.

As funcionalidades de mural, calendário, livro de recordações, cartinhas, planner e demais recursos serão apresentadas dentro dessas telas, sem a necessidade de criar uma página independente para cada funcionalidade.

### 2.2 Fluxo de navegação

Após realizar o login, o usuário será direcionada à sala compartilhada.

A partir da sala, poderá acessar o próprio quarto e as portas de visita das outras duas participantes. Dentro do quarto privado, haverá uma opção para retornar à sala.

Na tela de entrada, o usuário poderá escolher seu avatar e selecionar "esqueceu a chave?". O sistema enviará um link de recuperação para o e-mail vinculado à conta selecionada. Após acessar o link recebido, o usuário será direcionado de volta ao Cárites para cadastrar e confirmar uma nova senha.

## 3. Requisitos funcionais

### 3.1 Autenticação e acesso

-   **RF01:** O sistema deverá permitir que os usuários realizem login por meio de suas contas individuais.
-   **RF02:** O sistema deverá permitir que os usuários encerrem suas sessões.
-   **RF03:** O acesso à aplicação será restrito às três contas previamente autorizadas.
-   **RF04:** O sistema deverá identificar o usuário autenticada e direcioná-la à sala compartilhada após o login.
-   **RF05:** O sistema deverá permitir que cada usuário acesse seu próprio quarto privado.
-   **RF06:** O sistema deverá impedir que um usuário visualize ou altere os conteúdos privados dos quartos das demais participantes.
-   **RF07:** O  sistema deverá permitir a recuperação da senha por meio de um link de autorização enviado ao e-mail vinculado à conta. A nova senha somente poderá ser cadastrada após a confirmação pelo link recebido.

### 3.2 Sala compartilhada

A sala compartilhada será o ambiente coletivo da aplicação, permitindo que os três usuários acessem e gerenciem conteúdos em conjunto.

#### Mural de anotações

-   **RF08:** O sistema deverá permitir que os usuários visualizem as anotações publicadas no mural.
-   **RF09:** O sistema deverá permitir que qualquer usuário crie anotações no mural.
-   **RF10:** O sistema deverá permitir que os usuários editem e excluam as anotações existentes.
-   **RF11:** Cada anotação deverá manter a identificação de sua autora original, mesmo quando editada por outro usuário.

#### Calendário compartilhado

-   **RF12:** O sistema deverá disponibilizar um calendário acessível às três usuários.
-   **RF13:** O sistema deverá permitir que os usuários criem eventos e compromissos no calendário.
-   **RF14:** O sistema deverá permitir que os usuários visualizem, editem e excluam os eventos existentes.

#### Livro de recordações

-   **RF15:** O sistema deverá permitir que as três usuários visualizem os registros do livro de recordações.
-   **RF16:** O sistema deverá permitir que qualquer usuário crie novos registros.
-   **RF17:** Cada registro deverá conter título, texto, data e fotos.
-   **RF18:** O sistema deverá organizar os registros em ordem cronológica.
-   **RF19:** O sistema deverá permitir que cada usuário edite e exclua somente os registros criados por ele.

### 3.3 Quartos privados

cada usuário terá um quarto individual, cujo conteúdo privado será
acessível somente por sua respectiva dona.

#### Identidade e informações pessoais

-   **RF20:** O quarto deverá apresentar o nome do usuário, uma imagem de capa, um avatar e uma frase pessoal.
-   **RF21:** O quarto deverá apresentar uma seção de informações pessoais, contendo música do momento, comidas favoritas e lista de desejos.
-   **RF22:** A personalização visual dos quartos será realizada diretamente no código da aplicação, não sendo disponibilizada uma ferramenta de personalização para os usuários.

#### Caixa de correio

-   **RF23:** O sistema deverá permitir que um usuário envie cartinhas para os outros participantes.
-   **RF24:** O sistema deverá disponibilizar uma caixa de recebidas para cada usuário.
-   **RF25:** O sistema deverá apresentar as cartinhas recebidas como envelopes fechados, que poderão ser abertos pela destinatária.
-   **RF26:** O sistema deverá disponibilizar uma caixa de enviadas, permitindo que a remetente consulte cópias das cartinhas que enviou.
-   **RF27:** O sistema deverá permitir que a destinatária favorite as cartinhas recebidas.
-   **RF28:** O sistema deverá disponibilizar uma seção para consultar as cartinhas favoritas.

#### Organização pessoal

-   **RF29:** O sistema deverá disponibilizar uma lista de tarefas individual para cada usuário.
-   **RF30:** O sistema deverá permitir que o usuário crie, edite e exclua suas tarefas.
-   **RF31:** O sistema deverá permitir que o usuário defina prazos e marque tarefas como concluídas.
-   **RF32:** O sistema deverá disponibilizar um planner pessoal para organização de compromissos e atividades.
-   **RF33:** O sistema deverá disponibilizar um bloco de notas individual para anotações pessoais.

#### Diário de mídia

-   **RF34:** O sistema deverá disponibilizar um diário de mídia individual.
-   **RF35:** O sistema deverá permitir que o usuário registre livros, filmes, séries e músicas, conforme a seção 6.4.

### 3.4 Interações entre os usuários

#### Porta de visita

-   **RF36:** O sistema deverá disponibilizar uma porta de visita para cada quarto.
-   **RF37:** A porta de visita deverá apresentar uma versão pública e limitada das informações do quarto.
-   **RF38:** O sistema não deverá expor, pela porta de visita, os conteúdos privados do quarto.

#### Recadinhos de status

-   **RF39:** O sistema deverá permitir que cada usuário publique um recadinho curto de status, como "estudando", "com saudade" ou "quero fofocar".
-   **RF40:** O status deverá ser exibido na porta de visita do respectivo usuário.

#### Indicações

-   **RF41:** O sistema deverá permitir que um usuário indique livros ou filmes para outra participante.
-   **RF42:** O sistema deverá identificar quem realizou cada indicação.
-   **RF43:** O sistema deverá permitir que a destinatária adicione a indicação ao próprio diário de mídia ou a ignore.

## 4. Requisitos não funcionais

-   **RNF01 --- Privacidade:** Os dados privados de cada quarto deverão ser protegidos contra acesso por outros usuários.
-   **RNF02 --- Controle de acesso:** As permissões deverão ser aplicadas também no backend e no banco de dados, não apenas pela interface da aplicação.
-   **RNF03 --- Interface:** A aplicação deverá manter uma identidade visual consistente entre as telas.
-   **RNF04 --- Responsividade:** A interface deverá se adaptar a diferentes tamanhos de tela, incluindo computadores e dispositivos móveis.
das antes da implementação das respectivas funcionalidades.

## 5. Definições das funcionalidades

### 5.1 Porta de visita

A porta de visita será uma versão pública e limitada do quarto de cada usuário, acessível pelas outras participantes.

A página deverá apresentar:
- Avatar do usuário.
- Nome do usuário.
- Frase de boas-vindas.
- Recadinho de status.
- Seção "Sobre mim", contendo música do momento, comidas favoritas e lista de desejos.
- Opção para deixar uma cartinha.
- Opção para indicar um livro ou filme.

O conteúdo privado do quarto, como tarefas, planner, bloco de notas e cartinhas recebidas, não será exibido na porta de visita.

### 5.2 Recadinhos de status

Os recadinhos de status permanecerão visíveis na porta de visita até que sejam atualizados pelo próprio usuário. Não haverá expiração automática.

### 5.3 Planner pessoal

O planner será uma ferramenta individual de organização semanal, com as seguintes funcionalidades:

- Exibição da semana dividida em sete blocos, com opções para navegar para a semana anterior ou seguinte.
- Cadastro de compromissos pessoais com título, dia e horário opcional.
- Possibilidade de editar e excluir compromissos pessoais.
- Exibição automática das tarefas da lista de tarefas no dia correspondente ao prazo definido.
- Exibição dos eventos do calendário compartilhado, apenas para consulta, sem permitir alterações pelo planner.
- Um espaço de anotações com o título "Não esquecer".

### **5.4 Diário de mídia**

O diário de mídia permitirá que cada usuário registre e acompanhe livros, filmes, séries e músicas. Cada registro deverá conter um título, uma categoria e um status, que poderá ser "quero ver", "em andamento", "concluído" ou "abandonado".

Opcionalmente, o usuário poderá adicionar o nome do autor ou artista, uma capa por imagem ou link, uma nota de 1 a 5 estrelas, um comentário sobre a mídia, a data de conclusão e marcar o registro como favorito.

Quando uma mídia for adicionada por meio de uma indicação de outra amiga, o sistema deverá identificar automaticamente quem realizou a indicação.

### **5.5 Recuperação de senha**

A recuperação de senha será realizada por meio de um fluxo de
autorização por e-mail, acessível pela tela de entrada.

O processo deverá seguir as seguintes etapas:

1. O usuário escolherá seu avatar e selecionará "esqueceu a chave?".

2. O sistema identificará o e-mail vinculado à conta selecionada e
   solicitará ao Supabase o envio de um link de recuperação.

3. O site exibirá uma mensagem informando que o link foi enviado e
   que a alteração da senha ainda depende da autorização pelo e-mail.

4. Ao acessar o link recebido, o usuário retornará ao Cárites e
   encontrará a tela para cadastrar e confirmar uma nova senha.

5. Após confirmar a nova senha, o Supabase realizará a atualização
   da credencial e o usuário poderá voltar à tela de entrada.

A recuperação deverá utilizar o mecanismo de autenticação e
recuperação de senha oferecido pelo Supabase.