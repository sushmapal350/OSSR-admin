export interface JobApplication {
  _id: string;
  jobId: string;
  userId: string;
  jobTitle?: string;
  applicantName?: string;
  applicantEmail?: string;
  resumeUrl?: string;
  coverLetter?: string;
  status: 'pending' | 'shortlisted' | 'rejected';
  createdAt?: string;
  updatedAt?: string;
}

export interface ApplicationStatusUpdate {
  status: 'pending' | 'shortlisted' | 'rejected';
}
