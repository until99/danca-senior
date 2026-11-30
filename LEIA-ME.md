# Dança Sênior — app Android

Projeto Capacitor (WebView) com o protótipo em `www/index.html`.
Álbuns, danças, fotos, músicas e lixeira são salvos no próprio aparelho
(Preferences para os dados, Filesystem para fotos e MP3, pasta privada do app).

## Gerar o APK (no seu computador)

Pré-requisitos: Node 18+, Android Studio (inclui JDK e SDK).

1. `npm install`
2. `npx cap sync android`
3. `cd android && ./gradlew assembleDebug`
   - APK gerado em `android/app/build/outputs/apk/debug/app-debug.apk`
4. Copie o APK para o tablet e instale. Será preciso permitir
   "instalar apps de fontes desconhecidas" para o gerenciador de arquivos.

Para testar no Android Studio: abra a pasta `android/` e clique em Run.

## Atualizar o app depois de mudar `www/index.html`

`npx cap sync android` e gere o APK de novo.

## Observações

- Ao desinstalar o app, os dados salvos são apagados junto.
- A lixeira mantém os itens até o botão "Esvaziar lixeira".
- O APK de instalação direta é assinado com a chave de debug. Para publicar
  na Play Store é preciso gerar um APK/AAB assinado com chave de release.
