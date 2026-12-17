# rodar-noite.ps1
# Roda o OpenCode em loop seguindo as instrucoes do PROMPT_NOITE.md.
# - Se der erro (ex.: "Service temporarily overloaded"), espera (cada vez mais) e tenta de novo.
# - Depois de cada execucao, faz um commit de seguranca de qualquer coisa que sobrou.
# - No fim, roda os testes do servidor e o build do cliente e registra o resultado no log.
#
# Uso (dentro de C:\Projetos\Jogo, junto com o PROMPT_NOITE.md):
#   powershell -ExecutionPolicy Bypass -File .\rodar-noite.ps1

# ===== AJUSTE AQUI =====
$prompt = "Leia o arquivo PROMPT_NOITE.md e siga exatamente as instrucoes dele."
$maxHoras         = 12   # para sozinho depois de X horas
$maxExecucoes     = 0    # limite de execucoes bem-sucedidas (0 = ilimitado)
$maxSemProgresso  = 3    # para se X execucoes seguidas nao gerarem nenhum commit novo
$esperaInicial = 120    # segundos na 1a falha; dobra a cada falha seguida
$esperaMaxima  = 1800   # teto da espera (30 min)
$log           = "log-noite.txt"
# =======================

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

function Escreve($msg) {
    $linha = "[{0}] {1}" -f (Get-Date -Format "dd/MM HH:mm:ss"), $msg
    Write-Host $linha
    Add-Content -Path $log -Value $linha -Encoding UTF8
}

# Commit de seguranca: salva no Git qualquer alteracao que o OpenCode nao commitou
function Checkpoint {
    git add -A 2>&1 | Out-Null
    git diff --cached --quiet
    if ($LASTEXITCODE -ne 0) {
        git commit -m "checkpoint automatico (rodar-noite)" 2>&1 | Out-Null
        Escreve "Checkpoint de seguranca commitado."
    }
}

# Roda testes do servidor e build do cliente e registra o resultado
function Verifica {
    Escreve "Verificacao final: testes do servidor e build do cliente..."

    Push-Location server
    npm test 2>&1 | ForEach-Object { "$_" } | Out-Null
    $okServer = ($LASTEXITCODE -eq 0)
    Pop-Location

    Push-Location client
    npm run build 2>&1 | ForEach-Object { "$_" } | Out-Null
    $okClient = ($LASTEXITCODE -eq 0)
    Pop-Location

    if ($okServer) { Escreve "Testes do servidor: OK" } else { Escreve "Testes do servidor: FALHARAM" }
    if ($okClient) { Escreve "Build do cliente: OK" } else { Escreve "Build do cliente: FALHOU" }
}

# --- Conferencias iniciais ---
if (-not (Test-Path "PROMPT_NOITE.md")) {
    Write-Host "ERRO: PROMPT_NOITE.md nao encontrado nesta pasta. Coloque-o ao lado deste script."
    exit 1
}
git rev-parse --is-inside-work-tree 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) {
    Write-Host "ERRO: esta pasta nao e um repositorio Git. Rode 'git init' antes."
    exit 1
}
# FIM.txt de uma noite anterior faria o script parar na hora
if (Test-Path "FIM.txt") { Remove-Item "FIM.txt" }

$inicio       = Get-Date
$falhas       = 0
$execucoes    = 0
$semProgresso = 0

if ($maxExecucoes -gt 0) { $limiteExec = "$maxExecucoes execucoes" } else { $limiteExec = "execucoes ilimitadas" }
Escreve "Iniciando. Limite: $maxHoras h / $limiteExec."

while ($true) {
    if (Test-Path "FIM.txt") { Escreve "FIM.txt encontrado. Trabalho concluido."; break }
    if (((Get-Date) - $inicio).TotalHours -ge $maxHoras) { Escreve "Limite de horas atingido."; break }
    if ($maxExecucoes -gt 0 -and $execucoes -ge $maxExecucoes) { Escreve "Limite de execucoes atingido."; break }

    $headAntes = git rev-parse HEAD 2>$null
    Escreve "Rodando OpenCode (execucao $($execucoes + 1))..."
    opencode run --continue $prompt 2>&1 | ForEach-Object {
        "$_"
        Add-Content -Path $log -Value "$_" -Encoding UTF8
    }
    $codigo = $LASTEXITCODE

    Checkpoint
    $headDepois = git rev-parse HEAD 2>$null

    if ($codigo -eq 0) {
        $falhas = 0
        $execucoes++
        Escreve "Execucao concluida com sucesso."
        if ($headAntes -eq $headDepois) { $semProgresso++ } else { $semProgresso = 0 }
        if ($semProgresso -ge $maxSemProgresso) {
            Escreve "Parando: $maxSemProgresso execucoes seguidas sem nenhum commit novo (provavelmente nao ha mais o que fazer)."
            break
        }
        Start-Sleep -Seconds 10
    } else {
        $falhas++
        $espera = [Math]::Min($esperaInicial * [Math]::Pow(2, $falhas - 1), $esperaMaxima)
        Escreve "Falhou (codigo $codigo). Falha seguida n. $falhas. Esperando $espera s para tentar de novo..."
        Start-Sleep -Seconds $espera
    }
}

Checkpoint
Verifica
Escreve "Encerrado."
