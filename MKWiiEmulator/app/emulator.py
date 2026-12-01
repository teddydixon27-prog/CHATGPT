import os
import tkinter as tk
from tkinter import filedialog, messagebox

APP_NAME = "MKWii Emulator"
WII_MAGIC = bytes.fromhex("5d1c9ea3")
GC_MAGIC = bytes.fromhex("c2339f3d")

class EmulatorApp:
    def __init__(self, root):
        self.root = root
        root.title(APP_NAME)
        root.geometry("900x560")
        root.minsize(760, 480)
        root.configure(bg="#11151c")
        self.game_path = None
        self.game_info = None
        self._build_ui()

    def _build_ui(self):
        bg, panel, text, muted, accent = "#11151c", "#1b222d", "#eef3fa", "#9aa8ba", "#35a7ff"
        header = tk.Frame(self.root, bg=bg, padx=26, pady=22)
        header.pack(fill="x")
        tk.Label(header, text="MK WII EMULATOR", bg=bg, fg=text, font=("Segoe UI", 22, "bold")).pack(anchor="w")
        tk.Label(header, text="Wii emulator project · Game file loader", bg=bg, fg=muted, font=("Segoe UI", 10)).pack(anchor="w", pady=(4,0))
        body = tk.Frame(self.root, bg=panel, padx=22, pady=22)
        body.pack(fill="both", expand=True, padx=26, pady=(0,20))
        self.status_title = tk.Label(body, text="No game selected", bg=panel, fg=text, font=("Segoe UI", 18, "bold"))
        self.status_title.pack(anchor="w")
        self.status_sub = tk.Label(body, text="Select a Wii disc image to inspect and load it.", bg=panel, fg=muted, font=("Segoe UI", 10))
        self.status_sub.pack(anchor="w", pady=(6,18))
        self.file_box = tk.Label(body, text="No game file loaded", bg="#141a22", fg=muted, font=("Segoe UI", 10), anchor="w", padx=12, pady=12)
        self.file_box.pack(fill="x")
        self.details = tk.Label(body, text="", bg=panel, fg=text, font=("Consolas", 10), justify="left", anchor="w")
        self.details.pack(fill="x", pady=(14,10))
        buttons = tk.Frame(body, bg=panel)
        buttons.pack(anchor="w", pady=(8,0))
        self._button(buttons, "Load Game", self.load_game, accent).pack(side="left", padx=(0,9))
        self._button(buttons, "Change Game Data", self.change_data, "#596779").pack(side="left", padx=(0,9))
        self._button(buttons, "Start Game", self.start_game, "#21834c").pack(side="left", padx=(0,9))
        self._button(buttons, "Clear", self.clear_game, "#6d3e48").pack(side="left")
        bottom = tk.Frame(self.root, bg=bg, padx=26, pady=(0,15))
        bottom.pack(fill="x")
        tk.Label(bottom, text="Build 0.2 · File validation / UI prototype", bg=bg, fg=muted, font=("Segoe UI", 9)).pack(anchor="w")

    def _button(self, parent, label, command, color):
        return tk.Button(parent, text=label, command=command, bg=color, fg="white", activebackground=color, activeforeground="white", relief="flat", padx=16, pady=10, font=("Segoe UI", 10, "bold"), cursor="hand2")

    def choose_file(self):
        return filedialog.askopenfilename(title="Select Wii game disc image", filetypes=[("Disc images", "*.iso *.wbfs *.gcm *.img"), ("All files", "*.*")])

    def inspect_file(self, path):
        try:
            size = os.path.getsize(path)
            if size < 0x20:
                return None, "File is too small to contain a disc header."
            with open(path, "rb") as f:
                header = f.read(0x40)
            disc_id = header[:6].decode("ascii", errors="replace").strip("\\x00")
            magic = header[0x18:0x1c]
            if magic == WII_MAGIC:
                platform = "Wii disc image"
            elif magic == GC_MAGIC:
                platform = "GameCube disc image (not supported yet)"
            else:
                if path.lower().endswith(".wbfs"):
                    with open(path, "rb") as f:
                        container = f.read(4)
                    if container == b"WBFS":
                        return {"id": disc_id, "platform": "WBFS container", "size": size}, "WBFS container recognized; embedded disc validation is not implemented yet."
                return None, "Unrecognized disc image: Wii disc magic was not found."
            if not disc_id or len(disc_id) < 4 or not disc_id[:4].isalnum():
                return None, "Disc header ID is invalid."
            return {"id": disc_id, "platform": platform, "size": size}, None
        except OSError as e:
            return None, f"Could not read this file: {e}"

    def load_game(self):
        path = self.choose_file()
        if path:
            self._set_game(path)

    def change_data(self):
        if not self.game_path:
            messagebox.showinfo("Change Game Data", "Load a game first. Then you can replace its data file.")
            return
        path = self.choose_file()
        if path:
            self._set_game(path, replacing=True)

    def _set_game(self, path, replacing=False):
        info, error = self.inspect_file(path)
        if error:
            messagebox.showerror("Invalid game file", error)
            return
        self.game_path, self.game_info = path, info
        self.status_title.config(text="Game data changed" if replacing else "Game loaded", fg="#69dc9a")
        self.status_sub.config(text="File passed basic header/container checks. Game execution is not implemented yet.")
        self.file_box.config(text=path, fg="#dce7f4")
        self.details.config(text=f"Disc ID: {info['id']}\\nFormat: {info['platform']}\\nFile size: {self.format_size(info['size'])}")

    @staticmethod
    def format_size(size):
        units = ["B", "KB", "MB", "GB", "TB"]
        n = float(size)
        for unit in units:
            if n < 1024 or unit == units[-1]:
                return f"{n:.2f} {unit}"
            n /= 1024

    def start_game(self):
        if not self.game_path:
            messagebox.showwarning("No game", "Load a valid game file first.")
            return
        messagebox.showinfo("Emulation not ready", "This build validates game images but cannot boot Wii software yet.")

    def clear_game(self):
        self.game_path = self.game_info = None
        self.status_title.config(text="No game selected", fg="#eef3fa")
        self.status_sub.config(text="Select a Wii disc image to inspect and load it.")
        self.file_box.config(text="No game file loaded", fg="#9aa8ba")
        self.details.config(text="")

if __name__ == "__main__":
    root = tk.Tk()
    EmulatorApp(root)
    root.mainloop()
