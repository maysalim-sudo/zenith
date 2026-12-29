; Zenith's look for the Windows installer and uninstaller: its colours, pictures and words.
; Tauri includes this file near the top of its own installer script, before any page is declared.

!include WinVer.nsh

!define ZENITH_PAGE "07090A"
!define ZENITH_FIELD "1F2829"
!define ZENITH_TEXT "FAFAFA"
!define ZENITH_QUIET "9A9DA0"

SetFont "Segoe UI" 9
ShowInstDetails nevershow
ShowUninstDetails nevershow

!define MUI_BGCOLOR "${ZENITH_PAGE}"
!define MUI_TEXTCOLOR "${ZENITH_TEXT}"
!define MUI_HEADERIMAGE_RIGHT
!define MUI_CUSTOMFUNCTION_GUIINIT ZenithWindow
!define MUI_CUSTOMFUNCTION_UNGUIINIT un.ZenithWindow

!define MUI_WELCOMEPAGE_TITLE "Install Zenith"
!define MUI_WELCOMEPAGE_TEXT "Your shows, films and manga in one place, without ads.$\r$\n$\r$\nThis installs Zenith ${VERSION}. After that it keeps itself up to date.$\r$\n$\r$\nClick Next to begin."
; The first page to use these two is the folder page.
!define MUI_PAGE_HEADER_TEXT "Where to install"
!define MUI_PAGE_HEADER_SUBTEXT "This folder is fine for most people."
!define MUI_DIRECTORYPAGE_TEXT_TOP "Zenith goes into the folder below. To use another one, click Browse."

!macro NSIS_HOOK_PREFINISHPAGE
  ; Go straight on to the last page. An installation that fails still stops on its own page.
  !undef MUI_FINISHPAGE_NOAUTOCLOSE
  !define MUI_FINISHPAGE_TITLE "Zenith is ready"
  !define MUI_FINISHPAGE_TEXT "You'll find it in the Start menu. It updates itself from now on."
  !define MUI_FINISHPAGE_RUN_TEXT "Open Zenith"
!macroend

Var ZenithDark ; 1 when the window is drawn dark

!macro ZENITH_FUNCTIONS UN

; The window around the pages: title bar, bottom row and buttons.
Function ${UN}ZenithWindow
  Push $0
  Push $1
  StrCpy $ZenithDark 1
  ; Dark controls came with Windows 10 1809. People who use a high contrast theme keep their own colours.
  ${IfNot} ${AtLeastBuild} 17763
    StrCpy $ZenithDark 0
  ${EndIf}
  System::Call '*(i 12, i 0, p 0) p .r0'
  System::Call 'user32::SystemParametersInfoW(i 0x42, i 12, p r0, i 0)'
  System::Call '*$0(i, i .r1)'
  System::Free $0
  IntOp $1 $1 & 1
  ${If} $1 = 1
    StrCpy $ZenithDark 0
  ${EndIf}

  ${If} $ZenithDark = 1
    System::Call 'uxtheme::#135(i 2)' ; SetPreferredAppMode(ForceDark)
    System::Call 'uxtheme::#133(p $HWNDPARENT, i 1)' ; AllowDarkModeForWindow
    System::Call 'dwmapi::DwmSetWindowAttribute(p $HWNDPARENT, i 20, *i 1, i 4)' ; dark title bar
    SetCtlColors $HWNDPARENT "${ZENITH_TEXT}" "${ZENITH_PAGE}"
    SetCtlColors $mui.Header.SubText "${ZENITH_QUIET}" "${ZENITH_PAGE}"
    ; The light lines have no dark drawing: make them empty.
    GetDlgItem $0 $HWNDPARENT 1036
    System::Call 'user32::SetWindowPos(p r0, p 0, i 0, i 0, i 0, i 0, i 0x16)'
    System::Call 'user32::SetWindowPos(p $mui.Line.Standard, p 0, i 0, i 0, i 0, i 0, i 0x16)'
    System::Call 'user32::SetWindowPos(p $mui.Line.FullWindow, p 0, i 0, i 0, i 0, i 0, i 0x16)'
    EnableWindow $mui.Branding.Text 1
    ; The same text is there twice, for a raised look.
    SendMessage $mui.Branding.Background ${WM_SETTEXT} 0 "STR:"
    SetCtlColors $mui.Branding.Background "${ZENITH_QUIET}" "${ZENITH_PAGE}"
    SetCtlColors $mui.Branding.Text "${ZENITH_QUIET}" "${ZENITH_PAGE}"
    StrCpy $0 1
    ${DoWhile} $0 <= 3
      GetDlgItem $1 $HWNDPARENT $0
      System::Call 'uxtheme::#133(p r1, i 1)'
      System::Call 'uxtheme::SetWindowTheme(p r1, w "DarkMode_Explorer", p 0)'
      IntOp $0 $0 + 1
    ${Loop}
  ${EndIf}
  Pop $1
  Pop $0
FunctionEnd

; Windows draws the words of a box to tick in black, whatever colour is set. So the same words
; are put on top of them. Clicks go through to the box, which also keeps its words for screen readers.
Function ${UN}ZenithTick ; the box is in $1, its page in $0
  Push $2
  Push $3
  Push $4
  Push $5
  Push $6
  Push $7
  Push $8
  System::Call 'uxtheme::SetWindowTheme(p r1, w "DarkMode_Explorer", p 0)'
  SetCtlColors $1 "${ZENITH_TEXT}" "${ZENITH_PAGE}"
  System::Call 'user32::GetWindowLongW(p r1, i -16) i .r2'
  IntOp $2 $2 | 0x04000000 ; WS_CLIPSIBLINGS: it doesn't draw over the words
  System::Call 'user32::SetWindowLongW(p r1, i -16, i r2)'
  System::Call '*(i, i, i, i) p .r8'
  System::Call 'user32::GetWindowRect(p r1, p r8)'
  System::Call 'user32::MapWindowPoints(p 0, p r0, p r8, i 2)'
  System::Call '*$8(i .r2, i .r3, i, i .r4)' ; left, top, bottom
  System::Free $8
  System::Call '*(i 0, i 0) p .r8'
  SendMessage $1 0x1601 0 $8 ; BCM_GETIDEALSIZE
  System::Call '*$8(i .r5, i .r6)' ; width, height
  System::Free $8
  System::Call 'user32::GetDpiForWindow(p r1) i .r7'
  IntOp $7 $7 * 17
  IntOp $7 $7 / 96 ; the box and the gap after it
  IntOp $2 $2 + $7
  IntOp $5 $5 - $7
  IntOp $4 $4 + $3
  IntOp $4 $4 - $6
  IntOp $3 $4 / 2 ; in the middle of the box's height
  System::Call 'user32::GetWindowTextW(p r1, w .r7, i ${NSIS_MAX_STRLEN})'
  System::Call 'user32::CreateWindowExW(i 0, w "Static", w r7, i 0x50000280, i r2, i r3, i r5, i r6, p r0, p 0, p 0, p 0) p .r8'
  SendMessage $1 ${WM_GETFONT} 0 0 $7
  SendMessage $8 ${WM_SETFONT} $7 1
  SetCtlColors $8 "${ZENITH_TEXT}" "${ZENITH_PAGE}"
  System::Call 'user32::SetWindowPos(p r8, p 0, i 0, i 0, i 0, i 0, i 0x13)'
  Pop $8
  Pop $7
  Pop $6
  Pop $5
  Pop $4
  Pop $3
  Pop $2
FunctionEnd

; The page that is about to be shown, and everything on it.
Function ${UN}ZenithPage
  ${If} $ZenithDark <> 1
    Return
  ${EndIf}
  Push $0
  Push $1
  Push $2
  Push $3
  StrCpy $0 0
  ${Do}
    ; The page before it can still be there: do each page once.
    FindWindow $0 "#32770" "" $HWNDPARENT $0
    ${If} $0 P= 0
      ${ExitDo}
    ${EndIf}
    System::Call 'user32::GetPropW(p r0, w "ZenithDark") p .r1'
    ${If} $1 P<> 0
      ${Continue}
    ${EndIf}
    System::Call 'user32::SetPropW(p r0, w "ZenithDark", p 1)'
    SetCtlColors $0 "${ZENITH_TEXT}" "${ZENITH_PAGE}"
    System::Call 'user32::GetWindow(p r0, i 5) p .r1'
    ${DoWhile} $1 P<> 0
      System::Call 'user32::GetClassNameW(p r1, w .r2, i ${NSIS_MAX_STRLEN})'
      System::Call 'user32::GetWindowLongW(p r1, i -16) i .r3'
      ${If} $2 == "Button"
        IntOp $3 $3 & 0xF
        ${If} $3 = 7 ; a frame around other controls: always drawn light
          ShowWindow $1 0
        ${ElseIf} $3 <= 1
          System::Call 'uxtheme::#133(p r1, i 1)'
          System::Call 'uxtheme::SetWindowTheme(p r1, w "DarkMode_Explorer", p 0)'
        ${Else}
          Call ${UN}ZenithTick
        ${EndIf}
      ${ElseIf} $2 == "Edit"
        ; No light edge: the field's own colour shows where it is.
        IntOp $3 $3 & 0xFF7FFFFF
        System::Call 'user32::SetWindowLongW(p r1, i -16, i r3)'
        System::Call 'user32::GetWindowLongW(p r1, i -20) i .r3'
        IntOp $3 $3 & 0xFFFFFDFF
        System::Call 'user32::SetWindowLongW(p r1, i -20, i r3)'
        System::Call 'user32::SetWindowPos(p r1, p 0, i 0, i 0, i 0, i 0, i 0x37)'
        SetCtlColors $1 "${ZENITH_TEXT}" "${ZENITH_FIELD}"
      ${ElseIf} $2 == "msctls_progress32"
        System::Call 'uxtheme::SetWindowTheme(p r1, w " ", w " ")'
        System::Call 'user32::GetWindowLongW(p r1, i -20) i .r3'
        IntOp $3 $3 & 0xFFFDFFFF ; no sunken edge
        System::Call 'user32::SetWindowLongW(p r1, i -20, i r3)'
        System::Call 'user32::SetWindowPos(p r1, p 0, i 0, i 0, i 0, i 0, i 0x37)'
        SendMessage $1 0x409 0 0xC5D14F ; the bar, in Zenith's accent (blue, green, red)
        SendMessage $1 0x2001 0 0x29281F ; what is left to do
      ${ElseIf} $2 == "Static"
        SetCtlColors $1 "${ZENITH_TEXT}" "${ZENITH_PAGE}"
      ${EndIf}
      System::Call 'user32::GetWindow(p r1, i 2) p .r1'
    ${Loop}
  ${Loop}
  Pop $3
  Pop $2
  Pop $1
  Pop $0
FunctionEnd

!macroend
!insertmacro ZENITH_FUNCTIONS ""
!insertmacro ZENITH_FUNCTIONS "un."

; Every page runs this macro with SHOW just before it appears. This is its own code
; (Contrib/Modern UI 2/Pages.nsh) and one more call.
!macroundef MUI_PAGE_FUNCTION_CUSTOM
!macro MUI_PAGE_FUNCTION_CUSTOM TYPE
  !ifdef MUI_PAGE_CUSTOMFUNCTION_${TYPE}
    Call "${MUI_PAGE_CUSTOMFUNCTION_${TYPE}}"
    !undef MUI_PAGE_CUSTOMFUNCTION_${TYPE}
  !endif
  !if "${TYPE}" == "SHOW"
    Call ${MUI_PAGE_UNINSTALLER_FUNCPREFIX}ZenithPage
    ; After the folder page it installs. (A page that is skipped lies between them, so
    ; the button would say Next.)
    !ifdef MUI_DIRECTORYPAGE
      !ifndef MUI_INSTFILESPAGE
        SendMessage $mui.Button.Next ${WM_SETTEXT} 0 "STR:Install"
      !endif
    !endif
  !endif
!macroend

; Tauri's "already installed" page is not one of those. The last thing it does before it
; appears is to set the focus, so it is finished here.
!macroundef __NSD_SetFocus
!macro __NSD_SetFocus HWND
  !if "${__FUNCTION__}" == "PageReinstall"
    ; Updating by hand: installing over the old version is the first choice.
    ${If} $VersionCompareResult = 1
    ${AndIf} $ReinstallPageCheck == ""
      StrCpy $ReinstallPageCheck 2
      SendMessage $ReinstallFirstOption ${BM_SETCHECK} ${BST_UNCHECKED} 0
      SendMessage $ReinstallSecondOption ${BM_SETCHECK} ${BST_CHECKED} 0
    ${EndIf}
    Call ZenithPage
  !endif
  System::Call "user32::SetFocus(p${HWND})"
!macroend
