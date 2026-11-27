param([Parameter(Mandatory=$true)][string]$Archive)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$workspacePath = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$archivePath = [System.IO.Path]::GetFullPath((Join-Path $workspacePath $Archive))
$cachePath = [System.IO.Path]::GetFullPath((Join-Path $workspacePath 'docs/source-cache/doocs'))
if (-not $archivePath.StartsWith($workspacePath + [System.IO.Path]::DirectorySeparatorChar)) { throw 'Archive must be in the workspace.' }
if (-not $cachePath.StartsWith($workspacePath + [System.IO.Path]::DirectorySeparatorChar)) { throw 'Invalid source cache.' }
[System.IO.Directory]::CreateDirectory($cachePath) | Out-Null
$zip = [System.IO.Compression.ZipFile]::OpenRead($archivePath)
$count = 0
try {
  foreach ($entry in $zip.Entries) {
    $fileName = $null
    if ($entry.FullName -match '^leetcode-[a-f0-9]+/solution/[0-9]+-[0-9]+/([0-9]+)\.[^/]+/README_EN\.md$') {
      $problemNumber = [int]$Matches[1]
      if ($problemNumber -ge 1 -and $problemNumber -le 3920) { $fileName = "$problemNumber.md" }
    } elseif ($entry.FullName -match '^leetcode-[a-f0-9]+/LICENSE$') { $fileName = 'LICENSE.txt' }
    if ($null -eq $fileName) { continue }
    $destination = [System.IO.Path]::GetFullPath((Join-Path $cachePath $fileName))
    if (-not $destination.StartsWith($cachePath + [System.IO.Path]::DirectorySeparatorChar)) { throw 'Invalid extraction path.' }
    [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $destination, $true)
    $count++
  }
} finally { $zip.Dispose() }
Write-Output "Extracted $count reference documents into $cachePath"
