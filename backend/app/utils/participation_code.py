import secrets
import string
from typing import Optional, List
from sqlalchemy.orm import Session
from ..models.participant import Participant


class CodeGenerationConfig:
    """Configuration for participation code generation."""
    
    def __init__(
        self,
        length: int = 6,
        use_letters: bool = True,
        use_numbers: bool = True,
        use_lowercase: bool = False,
        use_uppercase: bool = True,
        custom_chars: Optional[str] = None,
        exclude_chars: Optional[str] = None
    ):
        self.length = length
        self.use_letters = use_letters
        self.use_numbers = use_numbers
        self.use_lowercase = use_lowercase
        self.use_uppercase = use_uppercase
        self.custom_chars = custom_chars
        self.exclude_chars = exclude_chars or ""
    
    def get_character_set(self) -> str:
        """Generate the character set based on configuration."""
        if self.custom_chars:
            chars = self.custom_chars
        else:
            chars = ""
            if self.use_numbers:
                chars += string.digits
            if self.use_letters:
                if self.use_uppercase:
                    chars += string.ascii_uppercase
                if self.use_lowercase:
                    chars += string.ascii_lowercase
        
        # Remove excluded characters
        if self.exclude_chars:
            chars = ''.join(c for c in chars if c not in self.exclude_chars)
        
        if not chars:
            raise ValueError("No characters available for code generation")
        
        return chars


def generate_participation_code(
    config: CodeGenerationConfig,
    db: Session,
    max_attempts: int = 100
) -> str:
    """
    Generate a unique participation code based on the provided configuration.
    
    Args:
        config: Configuration for code generation
        db: Database session to check for uniqueness
        max_attempts: Maximum number of attempts to generate a unique code
    
    Returns:
        A unique participation code
    
    Raises:
        ValueError: If unable to generate a unique code after max_attempts
    """
    char_set = config.get_character_set()
    
    for _ in range(max_attempts):
        code = ''.join(secrets.choice(char_set) for _ in range(config.length))
        
        # Check if code is unique
        existing = db.query(Participant).filter(
            Participant.participation_code == code
        ).first()
        
        if not existing:
            return code
    
    raise ValueError(f"Unable to generate unique participation code after {max_attempts} attempts")


def generate_multiple_participation_codes(
    config: CodeGenerationConfig,
    db: Session,
    count: int,
    max_attempts: int = 100
) -> List[str]:
    """
    Generate multiple unique participation codes.
    
    Args:
        config: Configuration for code generation
        db: Database session to check for uniqueness
        count: Number of codes to generate
        max_attempts: Maximum number of attempts per code
    
    Returns:
        List of unique participation codes
    """
    codes = []
    char_set = config.get_character_set()
    
    # Pre-fetch existing codes to avoid repeated database queries
    existing_codes = set(
        code[0] for code in db.query(Participant.participation_code).all()
        if code[0] is not None
    )
    
    attempts = 0
    while len(codes) < count and attempts < max_attempts * count:
        code = ''.join(secrets.choice(char_set) for _ in range(config.length))
        
        if code not in existing_codes and code not in codes:
            codes.append(code)
            existing_codes.add(code)
        
        attempts += 1
    
    if len(codes) < count:
        raise ValueError(f"Unable to generate {count} unique participation codes after {attempts} attempts")
    
    return codes


def regenerate_participation_code(
    participant_id: int,
    config: CodeGenerationConfig,
    db: Session
) -> Optional[str]:
    """
    Regenerate a participation code for an existing participant.
    
    Args:
        participant_id: ID of the participant
        config: Configuration for code generation
        db: Database session
    
    Returns:
        The new participation code, or None if participant not found
    """
    participant = db.query(Participant).filter(
        Participant.id == participant_id
    ).first()
    
    if not participant:
        return None
    
    new_code = generate_participation_code(config, db)
    participant.participation_code = new_code
    
    db.commit()
    db.refresh(participant)
    
    return new_code


# Default configurations
DEFAULT_CONFIG = CodeGenerationConfig()
NUMERIC_ONLY_CONFIG = CodeGenerationConfig(
    length=6,
    use_letters=False,
    use_numbers=True
)
ALPHA_ONLY_CONFIG = CodeGenerationConfig(
    length=6,
    use_letters=True,
    use_numbers=False,
    use_uppercase=True,
    use_lowercase=False
)
MIXED_CASE_CONFIG = CodeGenerationConfig(
    length=8,
    use_letters=True,
    use_numbers=True,
    use_uppercase=True,
    use_lowercase=True
) 