# Makes "Geography trainer" shortcuts on the Desktop and in the Start menu
# that run play.bat. Run it again if the project folder moves or is renamed:
#   powershell -ExecutionPolicy Bypass -File tools\make_shortcuts.ps1
#
# The shortcut starts play.bat minimized, so no black window flashes up.
# The icon is a Windows globe (placeholder).

$root = Split-Path -Parent $PSScriptRoot
$bat = Join-Path $root 'play.bat'
$shell = New-Object -ComObject WScript.Shell

foreach ($folder in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
    $path = Join-Path $folder 'Geography trainer.lnk'
    $link = $shell.CreateShortcut($path)
    $link.TargetPath = $bat
    $link.WorkingDirectory = $root
    $link.WindowStyle = 7  # minimized
    $link.IconLocation = "$env:SystemRoot\System32\shell32.dll,13"
    $link.Description = 'Map quiz: click the country it names'
    $link.Save()
    Write-Output "made $path"
}
