r"""Provision or update an administrator account safely from CLI or environment.

Usage:
    .\.venv\Scripts\python.exe -m scripts.provision_admin
"""

import getpass

from sqlalchemy import select

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.admin_user import AdminUser


def provision_admin_from_env() -> bool:
    """Create the initial admin account from ADMIN_EMAIL/ADMIN_PASSWORD if configured."""
    settings = get_settings()
    if not settings.admin_email or not settings.admin_password:
        return False

    email = settings.admin_email.strip().lower()
    db = SessionLocal()
    try:
        existing = db.scalar(select(AdminUser).where(AdminUser.email == email))
        if existing is not None:
            return False
        db.add(
            AdminUser(
                email=email,
                full_name=settings.admin_full_name,
                password_hash=hash_password(settings.admin_password),
                is_active=True,
            )
        )
        db.commit()
        return True
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def main() -> None:
    email = input("Admin email: ").strip().lower()
    if "@" not in email:
        raise SystemExit("Invalid email address.")
    full_name = input("Full name [Parking Administrator]: ").strip() or "Parking Administrator"
    password = getpass.getpass("Admin password (hidden): ")
    if len(password) < 8:
        raise SystemExit("Password must be at least 8 characters.")

    db = SessionLocal()
    try:
        admin = db.scalar(select(AdminUser).where(AdminUser.email == email))
        if admin is None:
            admin = AdminUser(
                email=email,
                full_name=full_name,
                password_hash=hash_password(password),
                is_active=True,
            )
            db.add(admin)
            action = "created"
        else:
            admin.full_name = full_name
            admin.password_hash = hash_password(password)
            admin.is_active = True
            action = "updated"
        db.commit()
        print(f"Administrator '{email}' {action} successfully.")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
