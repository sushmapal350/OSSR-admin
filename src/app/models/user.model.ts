export interface User {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: 'admin' | 'user' | 'recruiter' | 'candidate';
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserRoleUpdate {
  role: 'admin' | 'user' | 'recruiter' | 'candidate';
}
