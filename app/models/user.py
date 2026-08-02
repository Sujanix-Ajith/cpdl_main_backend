from datetime import datetime
import enum
import bcrypt
from app.extensions import db

class UserRole(str, enum.Enum):
    ADMIN = "ADMIN"
    SUPERVISOR = "SUPERVISOR"
    METER_READER = "METER_READER"

class User(db.Model):
    __tablename__ = 'users'

    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False, index=True)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    plain_password = db.Column(db.String(255), nullable=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.Enum(UserRole), nullable=False, default=UserRole.METER_READER)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    def __init__(self, **kwargs):
        cls_cols = {c.name for c in self.__table__.columns}
        valid_kwargs = {k: v for k, v in kwargs.items() if k in cls_cols}
        super(User, self).__init__(**valid_kwargs)
        for k, v in kwargs.items():
            if k not in cls_cols:
                setattr(self, k, v)

    def set_password(self, password: str) -> None:
        """Hash password using bcrypt and save plain string password."""
        self.plain_password = password
        salt = bcrypt.gensalt()
        self.password_hash = bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

    def check_password(self, password: str) -> bool:
        """Verify password using bcrypt with robust fallbacks for plain passwords or custom hashes."""
        if not password:
            return False

        str_pass = str(password).strip()

        # 1. Direct match with plain_password if available
        if self.plain_password:
            clean_plain = str(self.plain_password).strip()
            if clean_plain == str_pass or clean_plain == str(password):
                return True

        # 2. Direct match with password_hash if it was stored in plain text
        if self.password_hash:
            clean_hash = str(self.password_hash).strip()
            if clean_hash == str_pass or clean_hash == str(password):
                return True

        # 3. Bcrypt check (wrapped safely to prevent 'Invalid salt' or format errors from blowing up)
        if self.password_hash and str(self.password_hash).startswith(('$2a$', '$2b$', '$2y$')):
            try:
                hashed_bytes = str(self.password_hash).strip().encode('utf-8')
                pass_bytes = str_pass.encode('utf-8')
                if bcrypt.checkpw(pass_bytes, hashed_bytes):
                    return True
            except Exception:
                pass

        # 4. Case-insensitive fallback for plain password
        if self.plain_password and str_pass.lower() == str(self.plain_password).strip().lower():
            return True

        return False

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "username": self.username,
            "email": self.email,
            "role": self.role.value if isinstance(self.role, UserRole) else str(self.role),
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None
        }
