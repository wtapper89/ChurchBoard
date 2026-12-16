"""Windows fullscreen board launcher. Keep Win32 calls local to Windows."""
import ctypes
import os
import subprocess
from pathlib import Path


def monitor_bounds():
    from ctypes import wintypes

    bounds = []
    callback = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HANDLE, wintypes.HDC,
                                  ctypes.POINTER(wintypes.RECT), wintypes.LPARAM)

    @callback
    def collect(handle, dc, rect, data):
        r = rect.contents
        bounds.append((r.left, r.top, r.right, r.bottom))
        return True

    if not ctypes.windll.user32.EnumDisplayMonitors(None, None, collect, 0):
        raise ctypes.WinError()
    return sorted(bounds, key=lambda box: (box[:2] != (0, 0), box))


def find_browser():
    for relative in ("Microsoft/Edge/Application/msedge.exe", "Google/Chrome/Application/chrome.exe"):
        for name in ("ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"):
            root = os.environ.get(name)
            if root and (path := Path(root) / relative).is_file():
                return path
    raise FileNotFoundError("No Edge or Chrome installation found")


def open_board(url, monitor, directory):
    browser = find_browser()
    screens = monitor_bounds()
    if not screens:
        raise OSError("No active Windows display")
    left, top, right, bottom = screens[monitor - 1 if 1 <= monitor <= len(screens) else 0]
    # A separate profile keeps an existing browser from absorbing the launch
    # and ignoring the fullscreen and position switches.
    subprocess.Popen([
        str(browser), f"--user-data-dir={directory / 'board-browser' / browser.stem}",
        "--no-first-run", "--no-default-browser-check", "--disable-background-mode",
        f"--window-position={left},{top}", f"--window-size={right-left},{bottom-top}",
        "--start-fullscreen", "--new-window", url,
    ])
