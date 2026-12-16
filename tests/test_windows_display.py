import json
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from app import windows_display
from run import open_churchboard


class WindowsDisplayTests(unittest.TestCase):
    @patch("app.windows_display.subprocess.Popen")
    @patch("app.windows_display.find_browser", return_value=Path("msedge.exe"))
    @patch("app.windows_display.monitor_bounds", return_value=[(0, 0, 1920, 1080), (-1280, 0, 0, 720)])
    def test_left_display_and_disconnected_fallback(self, bounds, browser, launch):
        for index, position in [(2, "-1280,0"), (3, "0,0")]:
            windows_display.open_board("http://localhost/display/main", index, Path("profile"))
            args = launch.call_args.args[0]
            self.assertIn("--window-position=" + position, args)
            self.assertIn("--start-fullscreen", args)

    @patch("run.sys.platform", "win32")
    @patch("run.sys.frozen", True, create=True)
    @patch("run.load_config")
    @patch("run.webbrowser.open")
    @patch("app.windows_display.open_board")
    def test_login_and_shortcut(self, board, browser, config):
        file = Mock()
        config.return_value = Mock(data_file=file, scheme="http", port=8040)
        server = {"mac_startup_board": "audio", "mac_startup_monitor": 2}
        data = {"settings": {"server": server}, "dashboards": [{"slug": "audio"}]}
        file.read_text.return_value = json.dumps(data)
        open_churchboard("background")
        browser.assert_not_called()
        board.assert_not_called()
        open_churchboard("desktop")
        browser.assert_called_once_with("http://127.0.0.1:8040/desktop")
        server["mac_startup_enabled"] = True
        file.read_text.return_value = json.dumps(data)
        for page in ("background", "desktop"):
            board.reset_mock()
            open_churchboard(page)
            board.assert_called_once_with("http://127.0.0.1:8040/display/audio", 2, file.parent)
        board.side_effect = FileNotFoundError
        open_churchboard("desktop")
        browser.assert_called_with("http://127.0.0.1:8040/display/audio")
