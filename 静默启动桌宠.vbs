Option Explicit
Dim fso, shell, baseDir, electronExe, commandLine

Set fso = CreateObject("Scripting.FileSystemObject")
baseDir = fso.GetParentFolderName(WScript.ScriptFullName)
electronExe = baseDir & "\node_modules\electron\dist\electron.exe"

If Not fso.FileExists(electronExe) Then
  MsgBox "Electron is not installed." & vbCrLf & vbCrLf & _
         "Please run: npm.cmd install --save-dev electron", vbExclamation, "Momo & Yuki Desktop Pet"
  WScript.Quit 1
End If

Set shell = CreateObject("WScript.Shell")
shell.CurrentDirectory = baseDir
' 0 = hidden window, False = do not wait. Electron itself draws the pet.
commandLine = """" & electronExe & """ """ & baseDir & """"
shell.Run commandLine, 0, False