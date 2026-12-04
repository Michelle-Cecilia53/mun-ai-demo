import os
from dataclasses import dataclass
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[2] / '.env')

@dataclass
class Settings:
    database_url: str = os.getenv('DATABASE_URL', f"sqlite:///{Path(__file__).resolve().parents[1] / 'mun.db'}")
    origins: tuple[str, ...] = tuple(os.getenv('FRONTEND_ORIGINS', 'http://127.0.0.1:3000,http://localhost:3000').split(','))
    secure_cookie: bool = os.getenv('COOKIE_SECURE', 'false').lower() == 'true'
    session_hours: int = int(os.getenv('SESSION_HOURS', '12'))
    testing: bool = False

    @property
    def cookie_name(self):
        return '__Host-mun_session' if self.secure_cookie else 'mun_session'
