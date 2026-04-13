export type ApplicationStatus = 'pending' | 'selected' | 'rejected' | 'shortlisted';

export interface JobApplication {
  _id?: string;
  id?: string;
  jobId?: string;
  userId?: string;
  jobTitle?: string;
  title?: string;
  jobShortDescription?: string;
  shortDescription?: string;
  jobLongDescription?: string;
  longDescription?: string;
  description?: string;
  applicantName?: string;
  applicantEmail?: string;
  applicantPhone?: string;
  phone?: string;
  email?: string;
  name?: string;
  resumeUrl?: string;
  cvUrl?: string;
  resume?: string;
  cv?: string;
  coverLetter?: string;
  status: ApplicationStatus;
  createdAt?: string;
  appliedAt?: string;
  updatedAt?: string;
  job?: {
    _id?: string;
    id?: string;
    title?: string;
    shortDescription?: string;
    longDescription?: string;
    description?: string;
  };
  user?: {
    _id?: string;
    id?: string;
    name?: string;
    email?: string;
    phone?: string;
  };
}

export interface ApplicationStatusUpdate {
  status: 'pending' | 'selected' | 'rejected';
}

export interface ApplicationListResult {
  items: JobApplication[];
  total: number;
}
