# Painel da Lolita Store

## O que é

É uma página só da loja: **painel.storelolita.com.br**.
Ela digita **o e-mail dela** (Hotmail, Gmail, qualquer um) e recebe um **código de 6 números** pra entrar. Não tem senha pra decorar, e ninguém mais entra: o código só vai pro e-mail dela e vale 10 minutos. Depois de entrar, o aparelho fica conectado por 60 dias.

Lá dentro ela mexe em tudo que a Nuvemshop não deixa, e o site muda sozinho em cerca de 1 minuto:

| aba | o que faz |
|---|---|
| início | mostra o que chegou de novo (avaliação, pergunta) |
| avaliações | aprovar, recusar, editar, adicionar, escolher quais vão pra home, ver a foto da cliente |
| perguntas | responder (a resposta vai pro site e pro e-mail da cliente) e criar perguntas frequentes |
| vídeos | subir vídeo de qualquer tamanho (o painel deixa leve sozinho e tira a capa sozinho), ordenar, ligar/desligar |
| gire o look | escolher as fotos de cada look: elas viram a animação tipo GIF sozinhas. dá pra cortar, girar e ajustar a luz de cada foto |
| seções do site | mostrar ou esconder cada parte da página inicial com um botão |

Não tem nada pago. Quando a gente melhorar o painel, ele se atualiza sozinho pra ela.

---

## Ativar (uma vez só, uns 20 minutos)

Por trás, o painel usa três contas grátis: uma conta **Google** (guarda os dados e manda o código; pode ser a sua, a dona nunca vê), uma conta **GitHub** (onde a página fica) e o **Registro.br** (o domínio).
Eu não posso criar contas nem digitar senhas. Então o jeito mais fácil é este:

> **Você entra nas contas no navegador aqui do Claude, e eu faço todos os cliques.**
> Você só precisa: entrar nas contas, clicar em "Permitir" quando o Google perguntar, e copiar uma chave do GitHub pra planilha (eu não posso ver essa chave).

Se preferir fazer sozinha, o caminho completo está abaixo.

### 1. GitHub: onde a página fica
1. Crie uma conta grátis em github.com com o e-mail da loja (ex.: usuário `storelolita`).
2. **+ → New repository** → nome **painel** → **Public** → **Create repository**.
3. **uploading an existing file** → arraste tudo de dentro da pasta `lolita-painel` → **Commit changes**.
4. **Settings → Pages** → Branch **main** / **(root)** → **Save**. Em **Custom domain**: `painel.storelolita.com.br` → **Save**.

### 2. Registro.br: o endereço
1. registro.br → **storelolita.com.br** → **DNS → Editar zona** → **Nova entrada**.
2. Tipo **CNAME**, nome **painel**, dados **storelolita.github.io** (o seu usuário do GitHub + `.github.io`). Salve.
3. Depois de uns minutos, no GitHub (**Settings → Pages**), marque **Enforce HTTPS**.

### 3. GitHub: a chave do painel
1. Foto → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Nome `painel lolita`, validade **No expiration**, **Only select repositories → painel**, permissão **Contents: Read and write**.
3. **Generate token** e copie (começa com `github_pat_`). Não mande pra ninguém.

### 4. Google: a planilha (onde tudo fica guardado)
1. Crie uma planilha nova em sheets.google.com chamada **painel lolita**.
2. **Extensões → Apps Script** → apague o que tiver → cole tudo do arquivo `apps-script/Code.gs` → salvar.
3. **Implantar → Nova implantação** → engrenagem → **App da Web** → executar como **Eu**, acesso **Qualquer pessoa** → **Implantar** → **Autorizar** → sua conta → **Avançado → Acessar painel lolita → Permitir**.
   (o aviso aparece porque o app é da própria loja. é normal.)
4. Copie o link que termina em `/exec`.
5. Recarregue a planilha → menu **painel lolita → 1. configurar** → cole o que ele pedir: o link `/exec`, **o e-mail da dona**, `seu-usuario/painel` e a chave `github_pat_`.

Pronto. Só o e-mail da dona recebe o código para entrar.

### 5. Ligar o site
Me avise que eu ligo no tema (ou: Nuvemshop → Personalizar tema → Avaliações das clientes → **Link do painel da loja** → `https://painel.storelolita.com.br` → publicar).

### 6. Ligar com os pedidos da Nuvemshop (para os e-mails automáticos)
Serve para o painel mandar sozinho os e-mails: carrinho abandonado (2 lembretes), boas-vindas, pedir avaliação, "sentimos sua falta" e as campanhas. É grátis.
1. Crie uma conta de parceiro em **partners.nuvemshop.com.br** (com o e-mail que quiser).
2. Lá dentro: **Aplicativos → Criar aplicativo** → nome "painel lolita".
   - **Link de redirecionamento:** cole o link `/exec` da planilha (o mesmo do passo 4).
   - **Permissões:** marque *ler pedidos*, *ler produtos* e *ler clientes*.
3. Copie o **ID do app** e o **client secret**.
4. Na planilha: **painel lolita → ligar com a nuvemshop** → cole os dois → abra o link que aparecer → entre na Nuvemshop da loja → **aceitar**.

Pronto: aparece "loja ligada!". A partir daí, de hora em hora o painel olha os pedidos enviados.

**Carrinho abandonado:** se a Nuvemshop da loja já manda um e-mail de carrinho abandonado sozinha, desligue um dos dois para a cliente não receber repetido.

**Sobre os e-mails:** saem pelo Gmail da conta Google da planilha, com o nome "Lolita Store". O Gmail grátis deixa mandar uns 100 por dia; campanhas maiores saem aos poucos, sozinhas, nos dias seguintes. Campanha só vai para quem marcou "aceito receber novidades" na loja, e todo e-mail tem o link para sair da lista.

---

## Dúvidas comuns
- **Outra pessoa pode entrar?** Só se liberar o e-mail dela: planilha → **painel lolita → quem pode entrar no painel**.
- **O código não chegou:** olhe o spam (no Hotmail, "lixo eletrônico") e marque como "não é lixo".
- **Perdi o celular logado:** planilha → **painel lolita → sair do painel em todos os aparelhos**.
- **Vídeo muito grande:** pode mandar. O painel diminui antes de enviar; deixe a tela aberta até terminar.
- **Os dados das clientes** (e-mails) ficam só na planilha da loja e nunca aparecem no site.
