# Makes "Atlas Cognita" shortcuts on the Desktop and in the Start menu that
# run play.bat, and removes the old "Geography trainer" ones (the game's
# name until 2026-11-25). Run it again if the project folder moves or is renamed:
#   powershell -ExecutionPolicy Bypass -File tools\make_shortcuts.ps1
#
# The shortcut starts play.bat minimized, so no black window flashes up.
# The icon is a Windows globe (placeholder).

$root = Split-Path -Parent $PSScriptRoot
$bat = Join-Path $root 'play.bat'
$shell = New-Object -ComObject WScript.Shell

foreach ($folder in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
    $old = Join-Path $folder 'Geography trainer.lnk'
    if (Test-Path $old) { Remove-Item $old; Write-Output "removed $old" }
    $path = Join-Path $folder 'Atlas Cognita.lnk'
    $link = $shell.CreateShortcut($path)
    $link.TargetPath = $bat
    $link.WorkingDirectory = $root
    $link.WindowStyle = 7  # minimized
    $link.IconLocation = "$env:SystemRoot\System32\shell32.dll,13"
    $link.Description = 'Map quiz: click the country it names'
    $link.Save()
    Write-Output "made $path"
}
