from flask_jwt_extended import create_access_token, create_refresh_token, get_jwt
from app.repositories.user_repository import UserRepository
from app.utils.errors import AuthenticationError, NotFoundError
from app.extensions import jwt_blocklist
from app.models.user import User, UserRole

class AuthService:
    """Service handling Authentication and Token management."""

    def __init__(self, user_repo: UserRepository = None):
        self.user_repo = user_repo or UserRepository()

    def login(self, username: str, password: str) -> dict:
        user = self.user_repo.get_by_username(username)
        if not user:
            user = self.user_repo.get_by_email(username)
        if not user and username:
            # Fallback case-insensitive check
            all_users = self.user_repo.get_all()
            for u in all_users:
                if u.username and u.username.lower() == username.lower():
                    user = u
                    break
                if u.email and u.email.lower() == username.lower():
                    user = u
                    break

        if not user or not user.check_password(password):
            raise AuthenticationError("Invalid username or password")

        if not user.is_active:
            raise AuthenticationError("User account is disabled")

        role_str = user.role.value if isinstance(user.role, UserRole) else str(user.role)
        
        # Additional JWT claims
        additional_claims = {
            "role": role_str,
            "username": user.username
        }

        access_token = create_access_token(identity=str(user.id), additional_claims=additional_claims)
        refresh_token = create_refresh_token(identity=str(user.id), additional_claims=additional_claims)

        return {
            "success": True,
            "message": "Login successful",
            "access_token": access_token,
            "refresh_token": refresh_token,
            "user": user.to_dict()
        }

    def refresh(self, user_id: str) -> dict:
        user = self.user_repo.get_by_id(int(user_id))
        if not user or not user.is_active:
            raise AuthenticationError("User is inactive or not found")

        role_str = user.role.value if isinstance(user.role, UserRole) else str(user.role)
        additional_claims = {
            "role": role_str,
            "username": user.username
        }

        new_access_token = create_access_token(identity=str(user.id), additional_claims=additional_claims)
        return {
            "success": True,
            "message": "Token refreshed successfully",
            "access_token": new_access_token
        }

    def logout(self, jti: str) -> dict:
        jwt_blocklist.add(jti)
        return {
            "success": True,
            "message": "Successfully logged out"
        }

    def get_current_user(self, user_id: str) -> dict:
        user = self.user_repo.get_by_id(int(user_id))
        if not user:
            raise NotFoundError("User not found")

        return {
            "success": True,
            "user": user.to_dict()
        }
