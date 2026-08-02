class APIException(Exception):
    """Base Custom API Exception."""
    def __init__(self, message: str, status_code: int = 400, errors=None):
        super().__init__()
        self.message = message
        self.status_code = status_code
        self.errors = errors or []

    def to_dict(self):
        rv = {
            'success': False,
            'message': self.message
        }
        if self.errors:
            rv['errors'] = self.errors
        return rv

class NotFoundError(APIException):
    def __init__(self, message="Resource not found"):
        super().__init__(message=message, status_code=404)

class ValidationError(APIException):
    def __init__(self, message="Validation error", errors=None):
        super().__init__(message=message, status_code=400, errors=errors)

class AuthenticationError(APIException):
    def __init__(self, message="Authentication failed"):
        super().__init__(message=message, status_code=401)

class AuthorizationError(APIException):
    def __init__(self, message="Permission denied"):
        super().__init__(message=message, status_code=403)

class ConflictError(APIException):
    def __init__(self, message="Resource conflict"):
        super().__init__(message=message, status_code=409)
