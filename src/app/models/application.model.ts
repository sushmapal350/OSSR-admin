export interface JobApplication {
  _id: string;
  id?: string;
  jobId: string;
  userId: string;
  jobTitle?: string;
  title?: string;
  jobShortDescription?: string;
  shortDescription?: string;
  jobLongDescription?: string;
  longDescription?: string;
  description?: string;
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
