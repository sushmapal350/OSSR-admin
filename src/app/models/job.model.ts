export interface Job {
  _id: string;
  title: string;
  location: string;
  category: string;
  type?: string;
  employmentType?: string;
  experience?: string;
  experienceLevel?: 'intern' | 'junior' | 'mid' | 'senior' | 'lead';
  jobType?: 'Full Time' | 'Part Time' | 'Remote';
  salaryRange?: string;
  exactSalary?: number | null;
  salary?: number;
  shortDescription?: string;
  description?: string;
  degree?: string;
  responsibilities?: string[];
  skills?: string[];
  benefits?: string[];
  company?: string;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface JobQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  location?: string;
  type?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
