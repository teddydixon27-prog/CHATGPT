import json
import os
import queue
import subprocess
import threading
import urllib.request
from pathlib import Path
import tkinter as tk
from tkinter import filedialog, messagebox, ttk

APP_NAME = "N64 Lite"
ENGINE_URL = "https://github.com/gopher64/gopher64/releases/latest/download/gopher64-windows-x86_64.exe"
GAMES_DEFAULT = [
    {"id": "sm64", "name": "Super Mario 64", "rom": ""},
    {"id": "mk64", "name": "Mario Kart 64", "rom": ""},
]
DATA_DIR = Path(os.environ.get("APPDATA", str(Path.home()))) / "N64Lite"
ENGINE_DIR = DATA_DIR / "engine"
ENGINE_PATH = ENGINE_DIR / "gopher64.exe"
CONFIG_PATH = DATA_DIR / "games.json"

def load_games():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    games = {g["id"]: dict(g) for g in GAMES_DEFAULT}
    try:
        saved = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
        for item in saved.get("games", []):
            if item.get("id") in games:
                games[item["id"]]["rom"] = item.get("rom", "")
    except (OSError, ValueError, TypeError):
        pass
    return games

def save_games():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    CONFIG_PATH.write_text(json.dumps({"games": list(games.values())}, indent=2), encoding="utf-8")

class N64Lite:
    def __init__(self, root):
        self.root = root
        self.root.title("N64 Lite")
        self.root.geometry("720x620")
        self.root.minsize(600, 520)
        self.root.configure(bg="#101827")
        self.events = queue.Queue()
        self.pending_game = None
        self.busy = False
        self.cards = {}
        self.build_ui()
        self.refresh()
        self.root.after(100, self.process_events)

    def build_ui(self):
        header = tk.Frame(self.root, bg="#101827", padx=28, pady=24)
        header.pack(fill="x")
        tk.Label(header, text="N64 LITE", bg="#101827", fg="#ffffff",
                 font=("Segoe UI", 27, "bold")).pack(anchor="w")
        tk.Label(header, text="Your Nintendo 64 game library", bg="#101827", fg="#9aabc2",
                 font=("Segoe UI", 11)).pack(anchor="w", pady=(2, 0))

        engine = tk.Frame(self.root, bg="#1b293b", padx=16, pady=13)
        engine.pack(fill="x", padx=24, pady=(0, 12))
        self.engine_label = tk.Label(engine, text="", bg="#1b293b", fg="#dce7f5",
                                     font=("Segoe UI", 10))
        self.engine_label.pack(side="left", fill="x", expand=True)
        self.install_btn = tk.Button(engine, text="INSTALL / UPDATE ENGINE",
            command=self.install_engine, bg="#315a83", fg="white", activebackground="#3d6c9b",
            relief="flat", padx=13, pady=8, font=("Segoe UI", 9, "bold"))
        self.install_btn.pack(side="right")

        self.progress = ttk.Progressbar(self.root, mode="determinate", maximum=100)
        self.progress.pack(fill="x", padx=24, pady=(0, 8))
        self.status = tk.Label(self.root, text="Ready", bg="#101827", fg="#8fa2bc",
                               font=("Segoe UI", 9))
        self.status.pack(anchor="w", padx=27)

        self.library = tk.Frame(self.root, bg="#101827", padx=20, pady=12)
        self.library.pack(fill="both", expand=True)

        footer = tk.Frame(self.root, bg="#101827", padx=26, pady=15)
        footer.pack(fill="x")
        tk.Label(footer, text="Your ROM files stay where they are. N64 Lite remembers each game's file.",
                 bg="#101827", fg="#8496ad", font=("Segoe UI", 9)).pack(anchor="w")
        tk.Label(footer, text="Emulation, controller mapping, fullscreen and save states are provided by Gopher64.",
                 bg="#101827", fg="#8496ad", font=("Segoe UI", 9)).pack(anchor="w", pady=(3, 0))

    def refresh(self):
        for child in self.library.winfo_children():
            child.destroy()
        self.cards.clear()
        for game in games.values():
            card = tk.Frame(self.library, bg="#1b293b", padx=18, pady=16,
                            highlightthickness=1, highlightbackground="#2b405a")
            card.pack(fill="x", pady=8)
            tk.Label(card, text=game["name"], bg="#1b293b", fg="white",
                     font=("Segoe UI", 16, "bold")).pack(anchor="w")
            rom = game.get("rom", "")
            valid = bool(rom and Path(rom).is_file())
            text = f"Selected: {Path(rom).name}" if valid else ("ROM file not found — select it again" if rom else "No ROM selected")
            tk.Label(card, text=text, bg="#1b293b", fg="#a9bad0",
                     font=("Segoe UI", 9)).pack(anchor="w", pady=(5, 13))
            row = tk.Frame(card, bg="#1b293b")
            row.pack(anchor="w")
            tk.Button(row, text="PLAY", command=lambda g=game: self.play(g),
                      bg="#15966a", fg="white", activebackground="#117b57", relief="flat",
                      padx=25, pady=8, font=("Segoe UI", 10, "bold")).pack(side="left", padx=(0, 8))
            tk.Button(row, text="CHOOSE ROM", command=lambda g=game: self.choose_rom(g),
                      bg="#344b68", fg="white", activebackground="#405c7d", relief="flat",
                      padx=15, pady=8).pack(side="left", padx=(0, 8))
            if rom:
                tk.Button(row, text="CLEAR", command=lambda g=game: self.clear_rom(g),
                          bg="#344b68", fg="#ffb9b9", relief="flat", padx=13, pady=8).pack(side="left")

    def choose_rom(self, game):
        path = filedialog.askopenfilename(
            title=f"Choose {game['name']} ROM",
            filetypes=[("Nintendo 64 ROMs", "*.z64 *.n64 *.v64 *.rom"), ("All files", "*.*")]
        )
        if not path:
            return
        if Path(path).suffix.lower() not in (".z64", ".n64", ".v64", ".rom"):
            messagebox.showerror(APP_NAME, "Choose a valid N64 ROM file (.z64, .n64, .v64 or .rom).")
            return
        game["rom"] = path
        save_games()
        self.refresh()

    def clear_rom(self, game):
        if messagebox.askyesno(APP_NAME, f"Clear the saved ROM for {game['name']}?"):
            game["rom"] = ""
            save_games()
            self.refresh()

    def play(self, game):
        rom = game.get("rom", "")
        if not rom or not Path(rom).is_file():
            messagebox.showinfo(APP_NAME, f"Choose your {game['name']} ROM first.")
            self.choose_rom(game)
            rom = game.get("rom", "")
            if not rom or not Path(rom).is_file():
                return
        if not ENGINE_PATH.is_file():
            if messagebox.askyesno(APP_NAME, "The N64 engine is not installed. Download Gopher64 now? (about 60 MB)"):
                self.pending_game = game
                self.install_engine()
            return
        self.launch_game(game)

    def launch_game(self, game):
        try:
            rom_path = Path(game["rom"]).resolve()
            if not rom_path.is_file():
                raise FileNotFoundError(f"ROM file not found:\n{rom_path}")
            if not ENGINE_PATH.is_file():
                raise FileNotFoundError(f"Gopher64 was not found at:\n{ENGINE_PATH}")

            DATA_DIR.mkdir(parents=True, exist_ok=True)
            log_path = DATA_DIR / "last-launch.log"
            log_file = open(log_path, "w", encoding="utf-8", errors="replace")
            try:
                self.engine_process = subprocess.Popen(
                    [str(ENGINE_PATH), str(rom_path)],
                    cwd=str(DATA_DIR),
                    stdout=log_file,
                    stderr=subprocess.STDOUT,
                    creationflags=getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
                )
            finally:
                log_file.close()

            self.status.config(text=f"Starting {game['name']}...")
            self.root.after(2500, lambda p=self.engine_process, n=game["name"], l=log_path:
                            self.check_launch(p, n, l))
        except Exception as exc:
            messagebox.showerror(APP_NAME, f"Could not start the N64 engine:\n{exc}")
            self.status.config(text="Game launch failed")

    def check_launch(self, process, game_name, log_path):
        if process.poll() is None:
            self.status.config(text=f"{game_name} is running")
            return
        try:
            details = log_path.read_text(encoding="utf-8", errors="replace").strip()
        except OSError:
            details = ""
        if not details:
            details = "Gopher64 closed without writing an error message."
        if len(details) > 5000:
            details = details[-5000:]
        self.status.config(text=f"{game_name} failed to start")
        messagebox.showerror(
            APP_NAME,
            f"Gopher64 closed while starting {game_name}.\n\n"
            f"Diagnostic log: {log_path}\n\n{details}"
        )

    def install_engine(self):
        if self.busy:
            return
        self.busy = True
        self.install_btn.config(state="disabled")
        self.progress["value"] = 0
        self.status.config(text="Connecting to the official Gopher64 GitHub release...")
        thread = threading.Thread(target=self.download_engine, daemon=True)
        thread.start()

    def download_engine(self):
        temp = ENGINE_PATH.with_suffix(".download")
        try:
            ENGINE_DIR.mkdir(parents=True, exist_ok=True)
            request = urllib.request.Request(ENGINE_URL, headers={"User-Agent": "N64-Lite"})
            with urllib.request.urlopen(request, timeout=45) as response, open(temp, "wb") as output:
                total = int(response.headers.get("Content-Length", "0"))
                downloaded = 0
                while True:
                    chunk = response.read(1024 * 256)
                    if not chunk:
                        break
                    output.write(chunk)
                    downloaded += len(chunk)
                    percent = int(downloaded * 100 / total) if total else 0
                    self.events.put(("progress", percent, f"Downloading Gopher64... {downloaded // (1024*1024)} MB"))
            if temp.stat().st_size < 10_000_000:
                raise RuntimeError("The downloaded file was unexpectedly small. Please try again.")
            temp.replace(ENGINE_PATH)
            self.events.put(("installed",))
        except Exception as exc:
            try:
                if temp.exists():
                    temp.unlink()
            except Exception:
                pass
            self.events.put(("error", str(exc)))

    def process_events(self):
        try:
            while True:
                event = self.events.get_nowait()
                if event[0] == "progress":
                    self.progress["value"] = event[1]
                    self.status.config(text=event[2])
                elif event[0] == "installed":
                    self.busy = False
                    self.install_btn.config(state="normal")
                    self.progress["value"] = 100
                    self.engine_label.config(text="Gopher64 engine installed")
                    self.status.config(text="Engine ready")
                    messagebox.showinfo(APP_NAME, "N64 emulation engine installed successfully.")
                    if self.pending_game:
                        game = self.pending_game
                        self.pending_game = None
                        self.launch_game(game)
                elif event[0] == "error":
                    self.busy = False
                    self.install_btn.config(state="normal")
                    self.status.config(text="Engine installation failed")
                    messagebox.showerror(APP_NAME, "Could not download Gopher64:\n" + event[1])
        except queue.Empty:
            pass
        if ENGINE_PATH.is_file():
            self.engine_label.config(text="Gopher64 engine installed")
        else:
            self.engine_label.config(text="N64 engine not installed yet")
        self.root.after(100, self.process_events)

games = load_games()
root = tk.Tk()
app = N64Lite(root)
root.mainloop()
