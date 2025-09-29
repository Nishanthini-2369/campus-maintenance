-- Create users table for different roles
CREATE TABLE IF NOT EXISTS users (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'controller', 'technician', 'admin')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create campus structure tables
CREATE TABLE IF NOT EXISTS blocks (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name VARCHAR(10) NOT NULL,
  description TEXT
);

CREATE TABLE IF NOT EXISTS rooms (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  block_id UUID REFERENCES blocks(id),
  name VARCHAR(50) NOT NULL,
  type VARCHAR(20) NOT NULL CHECK (type IN ('classroom', 'lab', 'office', 'restroom', 'hall', 'library')),
  floor INTEGER NOT NULL
);

-- Create reports table
CREATE TABLE IF NOT EXISTS reports (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  room_id UUID REFERENCES rooms(id),
  issue_type VARCHAR(50) NOT NULL,
  description TEXT NOT NULL,
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'solved')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create messages table for controller-technician communication
CREATE TABLE IF NOT EXISTS messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  from_user_id UUID REFERENCES users(id),
  to_user_id UUID REFERENCES users(id),
  report_id UUID REFERENCES reports(id),
  message TEXT NOT NULL,
  status VARCHAR(20) DEFAULT 'sent' CHECK (status IN ('sent', 'read')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create technicians table with contact details
CREATE TABLE IF NOT EXISTS technicians (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  name VARCHAR(100) NOT NULL,
  mobile VARCHAR(15) NOT NULL,
  is_available BOOLEAN DEFAULT true
);

-- Insert default users
INSERT INTO users (username, password, role) VALUES
('SINCET', 'SINCET8217', 'controller'),
('StuSINCET', 'Stu8217', 'user'),
('TECSINCET', 'TEC8217', 'technician'),
('ADSINCET', 'ADSINCET8217', 'admin')
ON CONFLICT (username) DO NOTHING;

-- Insert blocks
INSERT INTO blocks (name, description) VALUES
('A', 'Main academic block with library, departments, and administrative offices'),
('B', 'Engineering and IT block with labs and departments'),
('C', 'Agriculture and science block with labs and auditorium')
ON CONFLICT DO NOTHING;

-- Get block IDs for room insertion
DO $$
DECLARE
    block_a_id UUID;
    block_b_id UUID;
    block_c_id UUID;
    tech_user_id UUID;
BEGIN
    SELECT id INTO block_a_id FROM blocks WHERE name = 'A';
    SELECT id INTO block_b_id FROM blocks WHERE name = 'B';
    SELECT id INTO block_c_id FROM blocks WHERE name = 'C';
    SELECT id INTO tech_user_id FROM users WHERE username = 'TECSINCET';

    -- Insert A Block rooms
    INSERT INTO rooms (block_id, name, type, floor) VALUES
    (block_a_id, 'Library', 'library', 1),
    (block_a_id, 'AI&DS Department', 'office', 1),
    (block_a_id, 'ASF1', 'classroom', 1),
    (block_a_id, 'ASF2', 'classroom', 1),
    (block_a_id, 'ASF3', 'classroom', 1),
    (block_a_id, 'ASF4', 'classroom', 1),
    (block_a_id, 'Seminar Hall', 'hall', 1),
    (block_a_id, 'Principal Room', 'office', 1),
    (block_a_id, 'Conference Hall', 'hall', 1),
    (block_a_id, 'IQAC Cell', 'office', 1),
    (block_a_id, 'Main Office', 'office', 1),
    (block_a_id, 'Engineering Office', 'office', 1),
    (block_a_id, 'Boys Restroom 1st Floor', 'restroom', 1),
    (block_a_id, 'Girls Restroom 1st Floor', 'restroom', 1),
    (block_a_id, 'Boys Restroom 2nd Floor', 'restroom', 2),
    (block_a_id, 'Girls Restroom 2nd Floor', 'restroom', 2),
    (block_a_id, 'AI&DS Lab', 'lab', 1),
    (block_a_id, 'CSE Lab', 'lab', 1);

    -- Insert B Block rooms
    INSERT INTO rooms (block_id, name, type, floor) VALUES
    (block_b_id, 'Engineering Practices Lab', 'lab', 0),
    (block_b_id, 'Robotics Lab', 'lab', 0),
    (block_b_id, 'ECE Lab', 'lab', 0),
    (block_b_id, 'ECE Department', 'office', 0),
    (block_b_id, 'BSF1', 'classroom', 0),
    (block_b_id, 'BSF2', 'classroom', 0),
    (block_b_id, 'BSF3', 'classroom', 0),
    (block_b_id, 'Exam Cell', 'office', 0),
    (block_b_id, 'IT Department', 'office', 1),
    (block_b_id, 'BFF1', 'classroom', 1),
    (block_b_id, 'BFF2', 'classroom', 1),
    (block_b_id, 'BFF3', 'classroom', 1),
    (block_b_id, 'IT Lab 1', 'lab', 1),
    (block_b_id, 'IT Lab 2', 'lab', 1),
    (block_b_id, 'CAD Lab', 'lab', 1),
    (block_b_id, 'BDH1', 'hall', 1),
    (block_b_id, 'BDH2', 'hall', 1),
    (block_b_id, 'CSF4', 'classroom', 1),
    (block_b_id, 'CSF5', 'classroom', 1),
    (block_b_id, 'CSF6', 'classroom', 1),
    (block_b_id, 'Mechanical Engineering Research Lab', 'lab', 1),
    (block_b_id, 'Tractor & Farm Engineering Lab', 'lab', 1),
    (block_b_id, 'S&H Department', 'office', 2),
    (block_b_id, 'Agri Department', 'office', 2),
    (block_b_id, 'Ladies Staff Restroom', 'restroom', 1),
    (block_b_id, 'Gents Staff Restroom', 'restroom', 0);

    -- Insert C Block rooms
    INSERT INTO rooms (block_id, name, type, floor) VALUES
    (block_c_id, 'Agriculture Department', 'office', 0),
    (block_c_id, 'CS1', 'classroom', 0),
    (block_c_id, 'CS2', 'classroom', 0),
    (block_c_id, 'CS3', 'classroom', 0),
    (block_c_id, 'CS4', 'classroom', 0),
    (block_c_id, 'CS5', 'classroom', 0),
    (block_c_id, 'CS6', 'classroom', 0),
    (block_c_id, 'Irrigation Lab', 'lab', 1),
    (block_c_id, 'Soil Science Lab', 'lab', 1),
    (block_c_id, 'Engineering Practices Lab', 'lab', 1),
    (block_c_id, 'Drawing Hall', 'hall', 1),
    (block_c_id, 'Physics Lab', 'lab', 2),
    (block_c_id, 'Chemistry Lab', 'lab', 2),
    (block_c_id, 'Auditorium', 'hall', 3),
    (block_c_id, 'Agri Lab', 'lab', 2),
    (block_c_id, 'Girls Restroom', 'restroom', 1),
    (block_c_id, 'Boys Restroom', 'restroom', 2);

    -- Insert technician details
    INSERT INTO technicians (user_id, name, mobile) VALUES
    (tech_user_id, 'Ragu', '8489889851'),
    (tech_user_id, 'Sivasubramaniyan', '8883174205')
    ON CONFLICT DO NOTHING;

END $$;
