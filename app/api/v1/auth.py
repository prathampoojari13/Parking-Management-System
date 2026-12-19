"""Authentication routes for administrator login, profile, and logout."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import (
    create_access_token,
    get_current_admin,
    verify_password,
)
from app.models.admin_user import AdminUser
from app.schemas.auth import AdminLoginRequest, AdminUserResponse, TokenResponse

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Authenticate administrator with email and password",
)
def login(
    payload: AdminLoginRequest,
    db: Session = Depends(get_db),
) -> TokenResponse:
    admin = db.scalar(
        select(AdminUser).where(AdminUser.email == payload.email)
    )
    if (
        admin is None
        or not admin.is_active
        or not verify_password(payload.password, admin.password_hash)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token, expires_in = create_access_token(subject=admin.email, admin_id=admin.id)
    return TokenResponse(
        access_token=token,
        expires_in=expires_in,
        admin=AdminUserResponse.model_validate(admin),
    )


@router.get(
    "/me",
    response_model=AdminUserResponse,
    summary="Get currently authenticated administrator",
)
def get_me(current_admin: AdminUser = Depends(get_current_admin)) -> AdminUserResponse:
    return AdminUserResponse.model_validate(current_admin)


@router.post(
    "/logout",
    summary="Logout current administrator session",
)
def logout(_current_admin: AdminUser = Depends(get_current_admin)) -> dict[str, str]:
    return {"status": "logged_out"}
