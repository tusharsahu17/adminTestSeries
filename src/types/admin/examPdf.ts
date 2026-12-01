export type ExamCategoryStatus = 'active' | 'inactive';
export type ExamPdfStatus = 'published' | 'draft' | 'inactive';

export interface ExamCategory {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  status: ExamCategoryStatus;
  totalPdfCount: number;
  notesCount: number;
  questionPapersCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PdfSubcategory {
  id: number;
  name: string;
  slug: string;
  pdfCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ExamPdf {
  id: number;
  examCategoryId: number;
  categoryName: string;
  categorySlug: string;
  subcategoryId: number;
  subcategoryName: string;
  subcategorySlug: string;
  title: string;
  description: string | null;
  fileName: string;
  originalName: string;
  filePath: string;
  fileUrl: string;
  storageProvider: string;
  viewUrl: string;
  downloadUrl: string;
  viewFullUrl?: string;
  downloadFullUrl?: string;
  fileSize: number;
  mimeType: string;
  status: ExamPdfStatus;
  uploadedAt: string;
  updatedAt: string;
}

export interface ExamPdfPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface UploadQueueItem {
  localId: string;
  file: File;
  title: string;
  status: 'pending' | 'uploading' | 'success' | 'error' | 'cancelled';
  progress: number;
  error?: string;
  abort?: () => void;
}
