# Site de gerenciamento

Site para organizar álbuns e fotos pelo computador. Ele usa o mesmo Supabase dos aparelhos.

## Como abrir

```
npm run admin
```

Depois, abra http://localhost:4400/admin/ e entre com o e-mail e a senha da conta do Supabase. A senha não fica salva em nenhum arquivo.

## O que dá para fazer

- Criar, renomear e excluir álbuns. Os álbuns excluídos vão para a lixeira do app e ainda podem ser restaurados lá.
- Escolher, ajustar ou remover a capa do álbum. Sem capa, o app usa a foto da primeira dança.
- Criar danças com foto e música, renomear, excluir e trocar a foto.
- **Ajustar a foto**:
  - Arraste a foto para posicionar e use o zoom para aproximar.
  - Gire a foto e corrija o brilho, o contraste e as cores.
  - A prévia ao lado mostra a tela do app (lista de álbuns, álbum aberto ou música tocando), no celular ou no tablet, em cada tamanho de texto.
  - Formato **Recortar no formato do cartão**: a foto fica exatamente como no cartão do app.
  - Formato **Foto inteira**: a foto não é cortada. Na tela de dança ela aparece inteira, mas o cartão ainda corta o meio.

## Como as mudanças chegam aos aparelhos

- O app busca as mudanças quando é aberto ou volta para a frente da tela.
- Vale a última alteração. Um aparelho que ficou sem internet e foi alterado depois pode sobrescrever o que foi feito no site.
- Cada foto ajustada é salva com um nome novo. A foto antiga continua no armazenamento.

## Publicar no GitHub Pages

O workflow [deploy-admin.yml](../.github/workflows/deploy-admin.yml) publica o site sozinho a cada push na `main` que mude o site, o visual do app ou os testes do site. Também dá para rodar pela aba **Actions** → "Deploy do site no GitHub Pages" → **Run workflow**.

O workflow tem três etapas:

1. **Testes do site**: se algum teste falhar, nada é publicado.
2. **Montar o site**: copia só `admin/`, o `www/index.html` (usado na prévia) e o `www/supabase.js`. Depois confere que nenhuma senha ou chave secreta foi junto.
3. **Publicar**: o site fica em `https://until99.github.io/danca-senior/admin/`.

Antes da primeira vez:

- **Settings → Pages → Build and deployment → Source:** escolha **GitHub Actions**.
- **Repositório privado:** o GitHub Pages só funciona em repositório privado com plano pago (Pro, Team ou Enterprise). No plano gratuito, só em repositório público. Mesmo com o repositório privado, o site publicado fica aberto na internet. Quem protege os dados é o login.
- **Supabase → Authentication → Sign In / Providers:** deixe **Allow new users to sign up** desligado. Assim ninguém cria conta pelo site.
