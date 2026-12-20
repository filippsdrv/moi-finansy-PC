param(
  [switch]$Check
)

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$jsDir = Join-Path $root 'js'
$bundlePath = Join-Path $jsDir 'bundle.js'

# Fixed bundle order. Update this list and rebuild only with this script.
$order = @(
  'debt-model.js',
  'debt-baseline.js',
  'debt-operations.js',
  'debt-compatibility.js',
  'app.js',
  'debt-ui.js',
  'rent-payments.js',
  'distribution.js',
  'financial-mode.js',
  'backup-reminder.js',
  'history-actions.js',
  'voluntary-debts.js',
  'expense.js',
  'income.js',
  'confirm-inapp.js',
  'transfer.js',
  'history-records.js',
  'batch.js',
  'accounts-page.js',
  'home.js',
  'nav-add.js',
  'theme.js',
  'mode-compare.js',
  'analytics-return.js',
  'day-sums.js',
  'art-svg.js',
  'theme-color.js',
  'no-zoom.js',
  'drive.js',
  'quick-save.js',
  'operation-groups.js',
  'home-card.js',
  'debts-stat.js',
  'debts-fit.js',
  'debt-chart.js',
  'invest.js',
  'analytics-v3.js',
  'categories.js',
  'subcategories.js',
  'modifications.js',
  'sources.js',
  'shifts.js',
  'calculator.js',
  'deeplink.js',
  'report.js',
  'center-tab.js',
  'score-info.js',
  'birthday-reminder.js',
  'day-tip.js',
  'debt-picker.js',
  'coach.js',
  'offline.js',
  'main-menu-flip.js',
  'tap-feedback.js',
  'home-progress.js',
  'categories-settings.js'
)

# Files loaded separately from bundle.js in index.html / boot code.
$separate = @(
  'income-stats.js',
  'lock-boot.js',
  'shift-history.js',
  'theme-boot.js'
)

$seen = @{}
foreach ($module in $order) {
  if ($seen.ContainsKey($module)) { throw "Duplicate module in bundle order: $module" }
  $seen[$module] = $true
  $modulePath = Join-Path $jsDir $module
  if (-not (Test-Path -LiteralPath $modulePath)) { throw "Bundle module not found: $module" }
}

$allModules = @(Get-ChildItem -LiteralPath $jsDir -Filter '*.js' -File | ForEach-Object { $_.Name } | Where-Object { $_ -ne 'bundle.js' })
foreach ($name in $allModules) {
  if (-not $seen.ContainsKey($name) -and ($separate -notcontains $name)) {
    throw "Module js/$name is not listed in bundle order."
  }
}

function Read-SourceText([string]$path) {
  $bytes = [System.IO.File]::ReadAllBytes($path)
  $offset = 0
  if ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) {
    $offset = 3
  }
  $text = [System.Text.Encoding]::UTF8.GetString($bytes, $offset, $bytes.Length - $offset)
  $text = $text.Replace("`r`n", "`n").Replace("`r", "`n")
  if (-not $text.EndsWith("`n")) { $text += "`n" }
  return $text
}

$parts = New-Object System.Collections.Generic.List[string]
foreach ($module in $order) {
  $parts.Add((Read-SourceText (Join-Path $jsDir $module)))
}
$expected = [string]::Join("`n;`n", $parts.ToArray())
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$expectedBytes = $utf8NoBom.GetBytes($expected)

if ($Check) {
  if (-not (Test-Path -LiteralPath $bundlePath)) {
    Write-Host 'bundle.js is missing. Run tools/build-js-bundle.ps1.'
    exit 1
  }
  $actualBytes = [System.IO.File]::ReadAllBytes($bundlePath)
  if ($expectedBytes.Length -ne $actualBytes.Length) {
    Write-Host ("bundle.js is out of date: expected {0} bytes, got {1}. Run tools/build-js-bundle.ps1." -f $expectedBytes.Length, $actualBytes.Length)
    exit 1
  }
  for ($i = 0; $i -lt $expectedBytes.Length; $i++) {
    if ($expectedBytes[$i] -ne $actualBytes[$i]) {
      Write-Host ("bundle.js is out of date at byte {0}. Run tools/build-js-bundle.ps1." -f $i)
      exit 1
    }
  }
  Write-Host ("bundle.js is up to date ({0} modules, {1} bytes)." -f $order.Count, $actualBytes.Length)
  exit 0
}

[System.IO.File]::WriteAllBytes($bundlePath, $expectedBytes)
Write-Host ("bundle.js rebuilt ({0} modules, {1} bytes)." -f $order.Count, $expectedBytes.Length)
