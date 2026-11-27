import os
from datetime import datetime


def log_event(message: str) -> None:
    """Appends timestamped system events to backend/logs/library.log."""
    backend_folder = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    logs_folder = os.path.join(backend_folder, "logs")
    os.makedirs(logs_folder, exist_ok=True)

    log_file = os.path.join(logs_folder, "library.log")
    current_time = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    log_message = f"[{current_time}] {message}\n"

    with open(log_file, "a", encoding="utf-8") as file:
        file.write(log_message)