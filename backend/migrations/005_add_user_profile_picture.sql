ALTER TABLE users
  ADD COLUMN first_name VARCHAR(25) NULL AFTER surname,
  ADD COLUMN last_name VARCHAR(25) NULL AFTER first_name,
  ADD COLUMN profile_picture VARCHAR(255) NULL AFTER email;

UPDATE users
SET first_name = firstname
WHERE (first_name IS NULL OR first_name = '') AND firstname IS NOT NULL;

UPDATE users
SET last_name = surname
WHERE (last_name IS NULL OR last_name = '') AND surname IS NOT NULL;
