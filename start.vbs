Option Explicit
Dim shell, fs, folder, url, cmd, i, request, ok
Set shell=CreateObject("WScript.Shell")
Set fs=CreateObject("Scripting.FileSystemObject")
folder=fs.GetParentFolderName(WScript.ScriptFullName)
shell.CurrentDirectory=folder
url="http://127.0.0.1:18329/"
cmd="node.exe """ & folder & "\serve.mjs"""
On Error Resume Next
shell.Run cmd,0,False
For i=1 To 35
 WScript.Sleep 150
 Set request=CreateObject("MSXML2.ServerXMLHTTP.6.0")
 request.setTimeouts 200,300,400,500
 request.open "GET",url & "manifest.webmanifest",False
 request.send
 ok=False
 If request.status=200 Then
   ok=InStr(request.responseText,"NUIST Connect")>0
 End If
 If ok Then Exit For
Next
If Not ok Then
 MsgBox "NUIST Connect could not start. Check Node.js and port 18329."
 WScript.Quit 1
End If
Dim edge
edge=shell.ExpandEnvironmentStrings("%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe")
If fs.FileExists(edge) Then
 shell.Run """" & edge & """ --app=" & url & " --window-size=460,920",1,False
Else
 shell.Run url,1,False
End If