from functools import wraps
from flask import jsonify
from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request, get_jwt
from app.utils.errors import AuthenticationError, AuthorizationError
from app.models.user import User, UserRole

def role_required(*allowed_roles):
    """
    Decorator to enforce Role Based Access Control (RBAC).
    Usage: @role_required(UserRole.ADMIN, UserRole.SUPERVISOR)
    """
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            claims = get_jwt()
            user_role = claims.get("role")
            
            # Convert string roles or enum roles to string for comparison
            allowed_role_strings = [
                r.value if isinstance(r, UserRole) else str(r) 
                for r in allowed_roles
            ]
            
            if user_role not in allowed_role_strings:
                raise AuthorizationError(
                    f"Access forbidden: Requires one of roles {allowed_role_strings}, but got '{user_role}'"
                )
            return fn(*args, **kwargs)
        return wrapper
    return decorator
