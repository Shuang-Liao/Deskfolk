# One local request per connection. The parent handles approvals asynchronously.
$ErrorActionPreference = 'Stop'
$encoding = [Text.UTF8Encoding]::new($false, $true)
[Console]::InputEncoding = $encoding
[Console]::OutputEncoding = $encoding
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$logon = $identity.Groups | Where-Object { $_.Value -like 'S-1-5-5-*' } | Select-Object -First 1
if (!$logon) { $logon = $identity.User }
$acl = [IO.Pipes.PipeSecurity]::new()
$acl.SetAccessRuleProtection($true,$false)
$acl.AddAccessRule([IO.Pipes.PipeAccessRule]::new($logon,'FullControl','Allow'))
$acl.AddAccessRule([IO.Pipes.PipeAccessRule]::new([Security.Principal.SecurityIdentifier]::new('S-1-5-2'),'FullControl','Deny'))
$pipe = [IO.Pipes.NamedPipeServerStream]::new($env:STUDIO_PIPE, 'InOut', 1, 'Byte', 'Asynchronous', 65536, 65536, $acl)
$parent = [Diagnostics.Process]::GetProcessById([int]$env:STUDIO_PARENT)
try {
  [Console]::WriteLine('ready')
  while (!$parent.HasExited) {
    $wait = $pipe.WaitForConnectionAsync()
    while (!$wait.Wait(1000)) { if ($parent.HasExited) { return } }
    try {
      $bytes = [byte[]]::new(65536)
      $buffer = [IO.MemoryStream]::new()
      $watch = [Diagnostics.Stopwatch]::StartNew()
      do {
        $read = $pipe.ReadAsync($bytes,0,$bytes.Length)
        if (!$read.Wait(3000) -or $watch.ElapsedMilliseconds -gt 5000) { throw 'timeout' }
        $n = $read.Result
        if (!$n -or $buffer.Length + $n -gt 1048576) { throw 'invalid length' }
        $buffer.Write($bytes,0,$n)
      } while ($bytes[$n-1] -ne 10)
      $line = $encoding.GetString($buffer.ToArray()).TrimEnd([char]10)
      if ($line.Contains([char]10) -or $line.Contains([char]13)) { throw 'multiline' }
      [Console]::WriteLine($line)
      $answer = [Console]::ReadLine()
      if ($null -eq $answer) { return }
      $data = $encoding.GetBytes($answer + [char]10)
      if (!$pipe.WriteAsync($data,0,$data.Length).Wait(5000)) { throw 'timeout' }
      # Wait for the reader to consume the frame before Disconnect discards any unread bytes.
      $null = $pipe.ReadAsync($bytes,0,1).Wait(2000)
    } catch {
      [Console]::Error.WriteLine('Pipe request failed: ' + $_.Exception.GetType().Name)
    } finally {
      $pipe.Disconnect()
    }
  }
} finally {
  $pipe.Dispose()
}
