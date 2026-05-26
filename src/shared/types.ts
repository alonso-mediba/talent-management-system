// Shared type definitions for talent-management-system

export type Role = 'employee' | 'manager' | 'hr_admin';
export type SkillStatus = 'pending' | 'approved' | 'rejected';

export interface Employee {
  id: string;
  name: string;
  email: string;
  departmentId: string;
  department: string;       // denormalized department name for display
  position: string;
  skills: string[];         // approved skill tag IDs
  pendingSkills: string[];  // pending skill tag IDs
  hireDate: string;         // YYYY-MM-DD
  bio: string;
  role: Role;
  passwordHash: string;     // "{16-byte-hex-salt}:{sha256hex}"
  createdAt: string;        // ISO 8601
  updatedAt: string;        // ISO 8601
}

// Public view — passwordHash excluded, pendingSkills excluded
export interface EmployeePublicView {
  id: string;
  name: string;
  email: string;
  departmentId: string;
  department: string;
  position: string;
  skills: string[];
  hireDate: string;
  bio: string;
  role: Role;
  createdAt: string;
  updatedAt: string;
}

// Detail view — includes pendingSkills (self / manager / hr_admin only)
export interface EmployeeDetailView extends EmployeePublicView {
  pendingSkills: string[];
}

export interface Skill {
  id: string;
  name: string;
  status: SkillStatus;
  aliases: string[];
  createdBy: string;
  reviewedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Department {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface Session {
  id: string;
  employeeId: string;
  role: Role;
  departmentId: string;
  expiresAt: string; // ISO 8601
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface PaginationParams {
  page: number;     // 1-based, default 1
  pageSize: number; // default 20
}

export interface EmployeeSearchQuery extends PaginationParams {
  departmentId?: string;
  position?: string;
  skills?: string[]; // AND search — employee must have ALL listed skill IDs
}

export interface CreateEmployeeInput {
  name: string;
  email: string;
  departmentId: string;
  position: string;
  skills?: string[];
  hireDate: string;
  bio?: string;
  role: Role;
  password: string;
}

export interface UpdateEmployeeInput {
  name?: string;
  departmentId?: string;
  position?: string;
  newSkillNames?: string[]; // added as pending via SkillService
  hireDate?: string;
  bio?: string;
}
