# פריסה: בדיקות, קומיט ודחיפה ל-GitHub. דחיפה ל-main מפעילה פריסה אוטומטית ב-Render וב-Vercel.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

function Invoke-Step($title, [scriptblock]$action) {
    Write-Host "`n$title" -ForegroundColor Cyan
    & $action
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[FAILED] $title" -ForegroundColor Red
        exit 1
    }
}

# 1. בדיקות לפני שמשהו יוצא מהמחשב
Invoke-Step "[1/5] Backend tests..." { npm --prefix backend test --silent }
Invoke-Step "[2/5] Frontend lint..."  { npm --prefix frontend run lint --silent }
Invoke-Step "[3/5] Frontend build..." { npm --prefix frontend run build --silent }

# 2. להראות מה ייכנס לקומיט ולבקש אישור
$changes = git status --short
if (-not $changes) {
    Write-Host "`nNothing to commit." -ForegroundColor Yellow
    exit 0
}
Write-Host "`nFiles that will be committed:" -ForegroundColor Cyan
$changes | ForEach-Object { Write-Host "  $_" }
$answer = Read-Host "`nCommit and push these files? (y/n)"
if ($answer -ne 'y') {
    Write-Host "Cancelled." -ForegroundColor Yellow
    exit 0
}

# קריאת הודעת הקומיט מהמשתמש; אם לא נכתב כלום, נשים הודעת ברירת מחדל
$commitMessage = Read-Host "Enter commit message"
if ([string]::IsNullOrWhiteSpace($commitMessage)) {
    $commitMessage = "Auto-update via script"
}

Invoke-Step "[4/5] Committing..." { git add -A; git commit -m "$commitMessage" }

$branch = git rev-parse --abbrev-ref HEAD
Invoke-Step "[5/5] Pushing '$branch' to GitHub..." { git push -u origin $branch }

if ($branch -eq 'main') {
    Write-Host "`n[SUCCESS] Pushed to main. Render and Vercel will deploy automatically." -ForegroundColor Green
} else {
    Write-Host "`n[SUCCESS] Pushed branch '$branch'. Nothing is deployed until it is merged into main." -ForegroundColor Green
}
