-- Update technician data with proper contact information
DO $$
DECLARE
    tech_user_id UUID;
    ragu_tech_id UUID;
    siva_tech_id UUID;
BEGIN
    SELECT id INTO tech_user_id FROM users WHERE username = 'TECSINCET';
    
    -- Delete existing technician records to avoid duplicates
    DELETE FROM technicians WHERE user_id = tech_user_id;
    
    -- Insert individual technician records
    INSERT INTO technicians (user_id, name, mobile, is_available) VALUES
    (tech_user_id, 'Ragu', '8489889851', true),
    (tech_user_id, 'Sivasubramaniyan', '8883174205', true);
    
END $$;
