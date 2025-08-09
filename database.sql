-- Create the database
CREATE DATABASE deliberation_platform;

-- Connect to the database
\c deliberation_platform

-- Create custom types
CREATE TYPE deliberationstatus AS ENUM ('DRAFT', 'ACTIVE', 'PAUSED', 'COMPLETED');
CREATE TYPE accesstype AS ENUM ('public', 'group_code', 'individual_participation_code');

-- Create users table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR NOT NULL UNIQUE,
    hashed_password VARCHAR NOT NULL,
    full_name VARCHAR NOT NULL,
    is_active BOOLEAN DEFAULT true,
    is_superuser BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create deliberations table
CREATE TABLE deliberations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR NOT NULL,
    description TEXT,
    status deliberationstatus DEFAULT 'DRAFT',
    config JSONB DEFAULT '{"modules": [], "pages": [], "totalPages": 1}'::jsonb,
    access_type accesstype DEFAULT 'public',
    access_groups JSONB DEFAULT '[]'::jsonb,
    creator_id INTEGER REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create participants table
CREATE TABLE participants (
    id SERIAL PRIMARY KEY,
    deliberation_id UUID REFERENCES deliberations(id) ON DELETE CASCADE,
    email VARCHAR NOT NULL,
    full_name VARCHAR,
    has_responded BOOLEAN DEFAULT false,
    responded_at TIMESTAMP WITH TIME ZONE,
    participation_code VARCHAR UNIQUE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create responses table
CREATE TABLE responses (
    id SERIAL PRIMARY KEY,
    deliberation_id UUID REFERENCES deliberations(id) ON DELETE CASCADE,
    session_id VARCHAR NOT NULL,
    vote VARCHAR NOT NULL,
    opinion_text TEXT,
    response_metadata JSONB DEFAULT '{}'::jsonb,
    is_flagged BOOLEAN DEFAULT false,
    flagged_by INTEGER REFERENCES users(id),
    flagged_at TIMESTAMP WITH TIME ZONE,
    flag_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_deliberations_creator_id ON deliberations(creator_id);
CREATE INDEX idx_participants_deliberation_id ON participants(deliberation_id);
CREATE INDEX idx_participants_invitation_token ON participants(invitation_token);
CREATE INDEX idx_responses_deliberation_id ON responses(deliberation_id);
CREATE INDEX idx_responses_session_id ON responses(session_id);
CREATE INDEX idx_responses_is_flagged ON responses(is_flagged);
CREATE INDEX idx_responses_flagged_by ON responses(flagged_by);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
CREATE TRIGGER update_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_deliberations_updated_at
    BEFORE UPDATE ON deliberations
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_participants_updated_at
    BEFORE UPDATE ON participants
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_responses_updated_at
    BEFORE UPDATE ON responses
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Create database user and grant privileges
CREATE USER deliberation_user WITH PASSWORD 'your-secure-password';
GRANT ALL PRIVILEGES ON DATABASE deliberation_platform TO deliberation_user;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO deliberation_user;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO deliberation_user;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO deliberation_user; 