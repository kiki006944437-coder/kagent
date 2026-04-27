import os
from pathlib import Path

from cryptography.fernet import Fernet

from ..config import settings


def _get_or_create_key() -> bytes:
    key_path = Path(settings.encryption_key_path)
    key_path.parent.mkdir(parents=True, exist_ok=True)
    if key_path.exists():
        return key_path.read_bytes()
    key = Fernet.generate_key()
    key_path.write_bytes(key)
    os.chmod(key_path, 0o600)
    return key


_fernet = Fernet(_get_or_create_key())


def encrypt(value: str) -> str:
    return _fernet.encrypt(value.encode()).decode()


def decrypt(value: str) -> str:
    return _fernet.decrypt(value.encode()).decode()
