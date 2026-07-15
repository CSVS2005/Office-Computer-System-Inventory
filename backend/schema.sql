-- Office Inventory System Database Schema for WAMP
-- Matches existing phpMyAdmin structure

CREATE DATABASE IF NOT EXISTS inventory_system CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE inventory_system;

CREATE TABLE IF NOT EXISTS users (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  admin_id INT NULL,
  surname VARCHAR(25) NOT NULL,
  first_name VARCHAR(25) NULL,
  last_name VARCHAR(25) NULL,
  firstname VARCHAR(25) NOT NULL,
  username VARCHAR(50) NOT NULL UNIQUE,
  email VARCHAR(100) NOT NULL UNIQUE,
  profile_picture VARCHAR(255) NULL,
  password VARCHAR(255) NOT NULL,
  role ENUM('Admin', 'Staff') NOT NULL DEFAULT 'Staff',
  created_by INT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_admin_id (admin_id),
  CONSTRAINT fk_users_admin_id FOREIGN KEY (admin_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS inventory_records (
  inventory_record_id INT AUTO_INCREMENT PRIMARY KEY,
  admin_id INT NOT NULL,
  assigned_user_id INT NULL,
  brand_model VARCHAR(150) NOT NULL,
  property_number VARCHAR(100),
  serial_number VARCHAR(100),
  status ENUM('Active', 'Defective', 'Under Maintenance', 'Retired') NOT NULL DEFAULT 'Active',
  processor VARCHAR(100),
  ram VARCHAR(50),
  hard_drive VARCHAR(100),
  graphics_card VARCHAR(100),
  network VARCHAR(100),
  optical_drive VARCHAR(100),
  display_device VARCHAR(100),
  avr_ups VARCHAR(100),
  printer VARCHAR(100),
  keyboard_mouse VARCHAR(100),
  operating_system VARCHAR(100),
  installed_software TEXT,
  remarks TEXT,
  inventory_date DATE NOT NULL,
  inventoried_by INT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_inventory_records_admin_id (admin_id),
  INDEX idx_inventory_records_admin_assigned (admin_id, assigned_user_id),
  CONSTRAINT fk_inventory_records_admin_id FOREIGN KEY (admin_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_inventory_records_assigned_user FOREIGN KEY (assigned_user_id) REFERENCES users(user_id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS activity_logs (
  log_id INT AUTO_INCREMENT PRIMARY KEY,
  admin_id INT NULL,
  user_id INT NULL,
  action VARCHAR(100) NOT NULL,
  description TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_activity_logs_admin_id (admin_id),
  CONSTRAINT fk_activity_logs_admin_id FOREIGN KEY (admin_id) REFERENCES users(user_id) ON DELETE CASCADE
);
