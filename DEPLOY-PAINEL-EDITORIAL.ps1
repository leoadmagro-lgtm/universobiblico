$ErrorActionPreference = 'Stop'

$projeto = "$env:USERPROFILE\universo-biblico"
Set-Location $projeto

if (!(Test-Path '.\package.json')) {
    throw 'Abra o terminal na pasta C:\Users\Monica\universo-biblico.'
}
if (!(Test-Path '.\supabase\functions\generate-editorial-content\index.ts')) {
    throw 'A função generate-editorial-content não foi encontrada. Extraia o pacote v0.7 na pasta do projeto.'
}
if (!(Test-Path '.\supabase\config.toml')) {
    throw 'O arquivo supabase\config.toml não foi encontrado.'
}
if (!(Test-Path '.\.env.local')) {
    throw 'Não encontrei .env.local na raiz. Precisamos da URL do projeto para identificar o Project ID.'
}

$envText = Get-Content '.\.env.local' -Raw
if ($envText -notmatch 'VITE_SUPABASE_URL\s*=\s*https://([a-z0-9-]+)\.supabase\.co') {
    throw 'Não consegui identificar o Project ID dentro de VITE_SUPABASE_URL no .env.local.'
}
$projectRef = $Matches[1]

Write-Host "Projeto Supabase identificado: $projectRef" -ForegroundColor Green
Write-Host 'Instalando a CLI oficial do Supabase como dependência de desenvolvimento...' -ForegroundColor Yellow
npm install --save-dev supabase

Write-Host 'Entre na CLI do Supabase. O navegador poderá abrir para autenticação.' -ForegroundColor Yellow
npx supabase login

Write-Host 'Vinculando esta pasta ao projeto Universo Bíblico...' -ForegroundColor Yellow
npx supabase link --project-ref $projectRef

Write-Host 'Publicando a Edge Function segura...' -ForegroundColor Yellow
npx supabase functions deploy generate-editorial-content --use-api

Write-Host 'PUBLICAÇÃO CONCLUÍDA. Agora confira se OPENAI_API_KEY foi cadastrada nos Edge Function Secrets do Supabase.' -ForegroundColor Green
