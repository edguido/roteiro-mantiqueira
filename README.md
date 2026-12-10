# Mantiqueira · Roteiros

Web app (PWA) dos roteiros pela Serra da Mantiqueira: Fim de semana Oeste, Fim de semana Leste e Viagem de 6 dias.

- Conteúdo em `data/roteiros.json`.
- Sem build: HTML, CSS e JavaScript. Leaflet e fontes vêm em `vendor/` e `fonts/` para funcionar offline.
- Publicação: GitHub Pages (branch `main`, pasta raiz).

Para testar localmente: `python3 -m http.server` e abra http://localhost:8000.

## Publicar uma versão nova

Aumente o número da versão nos quatro lugares, senão iPhone e iPad podem continuar mostrando a versão antiga:
`APP_NUM` e `APP_VERSAO` em `app.js`, `VERSION` em `sw.js`, o `?v=` em `index.html` e `version.json`.
Ao abrir, o app confere o `version.json` na rede e, se houver versão mais nova, atualiza sozinho.
