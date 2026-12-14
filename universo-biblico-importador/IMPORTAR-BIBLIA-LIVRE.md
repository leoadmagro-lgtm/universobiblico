# Importador da Bíblia Livre — Universo Bíblico

Este pacote importa o arquivo `porbr2018_vpl.txt` para `public.bible_verses` usando a chave secreta do Supabase somente em um script Node executado localmente.

## Pré-requisitos

- Projeto aberto na pasta `C:\Users\Monica\universo-biblico`.
- Dependência `@supabase/supabase-js` já instalada.
- Arquivo da Bíblia Livre em:
  `%USERPROFILE%\Downloads\universo-biblico-blivre\extraido\porbr2018_vpl.txt`
- `.env.local` contendo `VITE_SUPABASE_URL`.
- Secret Key do Supabase (começa com `sb_secret_...`). Ela não é a Publishable Key.

## Configuração

1. Extraia o ZIP deste pacote na raiz do projeto `universo-biblico`, mesclando a pasta `scripts`.
2. No PowerShell, estando na raiz do projeto, execute `notepad .env.import.local`.
3. Coloque apenas esta linha, substituindo pelo valor da Secret Key do projeto Universo Bíblico:

   `SUPABASE_SECRET_KEY=sb_secret_COLE_SUA_CHAVE_AQUI`

4. Salve e feche o Bloco de Notas. Não envie essa chave em mensagens, não coloque prefixo `VITE_` e não use a Publishable Key.
5. Execute:

   `node .\scripts\import-bible-livre.mjs`

O script adiciona `.env.import.local` ao `.gitignore`, valida o arquivo e os 66 livros antes de começar, registra a atribuição em `knowledge_sources` e envia os versículos em lotes. Ele usa `upsert` pela referência bíblica, então pode ser executado novamente sem criar versículos duplicados.

## Segurança

A Secret Key ignora RLS e tem acesso administrativo. Este script só a utiliza no processo Node local, nunca no código `src/` do React. Depois de importar, remova o arquivo `.env.import.local` ou mantenha-o protegido e ignorado pelo Git. Nunca faça commit dele e nunca publique a chave.

## Atribuição registrada

Bíblia Livre (BL), edição 2018. Copyright © 2018 Diego Santos, Mario Sérgio e Marco Teles. Fonte: https://ebible.org/find/show.php?id=porbr2018. Licença: Creative Commons Atribuição 3.0 Brasil (CC BY 3.0 BR): https://creativecommons.org/licenses/by/3.0/br/.
