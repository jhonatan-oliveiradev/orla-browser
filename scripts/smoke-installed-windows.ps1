param(
  [Parameter(Mandatory = $true)][string]$AppPath,
  [Parameter(Mandatory = $true)][string]$FixtureBase
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Windows.Forms

function Wait-For([string]$Description, [scriptblock]$Probe) {
  $timer = [Diagnostics.Stopwatch]::StartNew()
  while ($timer.Elapsed.TotalSeconds -lt 20) {
    $value = & $Probe
    if ($null -ne $value -and $value -ne $false) { return $value }
    Start-Sleep -Milliseconds 150
  }
  throw "No result for: $Description"
}

function Find-Window([string]$Title) {
  $owner = [System.Windows.Automation.PropertyCondition]::new(
    [System.Windows.Automation.AutomationElement]::ProcessIdProperty, [int]$app.Id)
  $windows = [System.Windows.Automation.AutomationElement]::RootElement.FindAll(
    [System.Windows.Automation.TreeScope]::Children, $owner)
  foreach ($window in $windows) {
    if ($window.Current.Name -like $Title) { return $window }
  }
}

function Find-Control($Window, [string]$Name, $Type = $null) {
  $nameMatch = [System.Windows.Automation.PropertyCondition]::new(
    [System.Windows.Automation.AutomationElement]::NameProperty, $Name)
  $condition = $nameMatch
  if ($null -ne $Type) {
    $typeMatch = [System.Windows.Automation.PropertyCondition]::new(
      [System.Windows.Automation.AutomationElement]::ControlTypeProperty, $Type)
    $condition = [System.Windows.Automation.AndCondition]::new($nameMatch, $typeMatch)
  }
  $Window.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $condition)
}

function Focus-Window($Window) {
  if (!$keyboard.AppActivate($Window.Current.Name)) {
    throw "Could not activate the Orla test window."
  }
}

function Enter-Text($Window, [string]$Name, [string]$Text) {
  $control = Wait-For $Name { Find-Control $Window $Name }
  Focus-Window $Window
  $control.SetFocus()
  [System.Windows.Forms.SendKeys]::SendWait('^a')
  [System.Windows.Forms.SendKeys]::SendWait($Text)
  [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
}

function Enter-PrivateAddress($Window, [string]$Name, [string]$Address) {
  # Use the accessible edit value rather than a sequence of typed characters.
  # Enter still submits through the actual private toolbar, not through IPC.
  $edit = [System.Windows.Automation.ControlType]::Edit
  $control = Wait-For 'private address edit control' { Find-Control $Window $Name $edit }
  Focus-Window $Window
  $control.SetFocus()
  $valuePattern = $control.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern)
  $valuePattern.SetValue($Address)
  $null = Wait-For 'private address readback' { $valuePattern.Current.Value -ceq $Address }
  $control.SetFocus()
  $null = Wait-For 'private address keyboard focus' { $control.Current.HasKeyboardFocus }
  [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
  Write-Output 'Installed executable: private address verified and submitted through the toolbar.'
}

function Click-Button($Window, [string]$Name) {
  $control = Wait-For $Name { Find-Control $Window $Name ([System.Windows.Automation.ControlType]::Button) }
  $button = $control.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
  $button.Invoke()
}

function Confirm-Page($Window, [string]$Heading) {
  $null = Wait-For $Heading { Find-Control $Window $Heading ([System.Windows.Automation.ControlType]::Text) }
}

$keyboard = New-Object -ComObject WScript.Shell
$address = 'Pesquisar ou digitar endere' + [char]0x00E7 + 'o'
$code = 'C' + [char]0x00F3 + 'digo de teste'
$active = 'Sess' + [char]0x00E3 + 'o de teste ativa'
$unauthorized = 'Prova HTTP 401'
$login = $FixtureBase + '/orla-test-login'
$app = Start-Process -FilePath $AppPath -PassThru
try {
  $normal = Wait-For 'main Orla window' { Find-Window '*Orla Browser*' }
  Enter-Text $normal $address $login
  Enter-Text $normal 'Senha de teste' 'orla-fixture-only'
  Enter-Text $normal $code '162534'
  Confirm-Page $normal $active
  Write-Output 'Installed executable: synthetic sign-in and second step passed.'

  # Invoke a real, accessible control that belongs to the app toolbar.
  # This avoids depending on the runner delivering a keyboard accelerator across WebViews.
  $privateButton = 'Abrir janela privada'
  Focus-Window $normal
  Click-Button $normal $privateButton
  Write-Output 'Installed executable: invoked the private-window toolbar button.'
  try {
    $private = Wait-For 'private Orla window after toolbar invocation' { Find-Window '*Janela privada*' }
  } catch {
    $app.Refresh()
    if ($app.HasExited) { throw "Orla exited after invoking the private window (code $($app.ExitCode))." }
    throw "The private-window toolbar button was invoked, but UI Automation did not see the native window: $($_.Exception.Message)"
  }
  Enter-PrivateAddress $private $address ($login + '/private-proof')
  Confirm-Page $private $unauthorized
  Focus-Window $private
  [System.Windows.Forms.SendKeys]::SendWait('%{F4}')
  $null = Wait-For 'private window closed' { $null -eq (Find-Window '*Janela privada*') }
  Write-Output 'Installed executable: signed-in cookie was not shared with private navigation.'

  Enter-Text $normal $address ($login + '/session')
  Confirm-Page $normal $active
  Click-Button $normal 'Sair'
  Confirm-Page $normal 'Entrada de teste'
  # The fixture emits this proof only after accepting the authenticated POST.
  # It re-requests the protected route in this same normal WebView.
  Confirm-Page $normal $unauthorized
  Write-Output 'Installed executable: logout invalidated the synthetic session.'
} finally {
  $app.Refresh()
  if (!$app.HasExited) { Stop-Process -Id $app.Id }
}
