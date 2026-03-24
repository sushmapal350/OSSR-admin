export interface Job {
  _id: string;
  title: string;
  company: string;
  location: string;
  category: string;
  experienceLevel?: 'intern' | 'junior' | 'mid' | 'senior' | 'lead';
  salary: number;
  description: string;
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
