import apiClient from '../apiClient';
import type {
  ExamCategory,
  ExamCategoryStatus,
  ExamPdf,
  ExamPdfPagination,
  ExamPdfStatus,
  PdfSubcategory,
} from '../../types/admin/examPdf';

const BASE_URL = (process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:5001').replace(/\/+$/, '');

function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token');
}

export const examPdfService = {
  // Categories
  getCategories: async (params?: { status?: string; search?: string }): Promise<ExamCategory[]> => {
    const res = await apiClient.get('/api/exam-categories', { params });
    return res.data?.data || [];
  },

  createCategory: async (payload: {
    name: string;
    description?: string;
    status?: ExamCategoryStatus;
  }): Promise<ExamCategory> => {
    const res = await apiClient.post('/api/exam-categories', payload);
    return res.data?.data;
  },

  updateCategory: async (
    id: number,
    payload: {
      name?: string;
      description?: string;
      status?: ExamCategoryStatus;
    }
  ): Promise<ExamCategory> => {
    const res = await apiClient.put(`/api/exam-categories/${id}`, payload);
    return res.data?.data;
  },

  deleteCategory: async (id: number): Promise<void> => {
    await apiClient.delete(`/api/exam-categories/${id}`);
  },

  // Subcategories
  getSubcategories: async (): Promise<PdfSubcategory[]> => {
    const res = await apiClient.get('/api/pdf-subcategories');
    return res.data?.data || [];
  },

  // PDFs
  getPdfs: async (params?: {
    categoryId?: number;
    subcategoryId?: number;
    status?: string;
    search?: string;
    sortBy?: string;
    order?: 'ASC' | 'DESC';
    page?: number;
    limit?: number;
  }): Promise<{ pdfs: ExamPdf[]; pagination: ExamPdfPagination }> => {
    const res = await apiClient.get('/api/admin/exam-pdfs', { params });
    return {
      pdfs: res.data?.data || [],
      pagination: res.data?.pagination || {
        total: 0,
        page: 1,
        limit: 10,
        totalPages: 1,
      },
    };
  },

  uploadSingleWithProgress: (
    params: {
      file: File;
      title: string;
      examCategoryId: number;
      subcategoryId: number;
      description?: string;
      status?: ExamPdfStatus;
    },
    onProgress: (percent: number) => void,
    onRegisterAbort: (abortFn: () => void) => void
  ): Promise<ExamPdf> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const formData = new FormData();
      formData.append('files', params.file);
      formData.append('examCategoryId', String(params.examCategoryId));
      formData.append('subcategoryId', String(params.subcategoryId));
      formData.append('title', params.title.trim());
      if (params.description) {
        formData.append('description', params.description.trim());
      }
      if (params.status) {
        formData.append('status', params.status);
      }

      onRegisterAbort(() => {
        xhr.abort();
      });

      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable) {
          const percent = Math.round((event.loaded / event.total) * 100);
          onProgress(percent);
        }
      });

      xhr.addEventListener('load', () => {
        try {
          const json = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300 && json.success) {
            const uploaded = Array.isArray(json.data) ? json.data[0] : json.data;
            onProgress(100);
            resolve(uploaded);
          } else {
            reject(new Error(json.error || json.message || `Upload failed (${xhr.status})`));
          }
        } catch {
          reject(new Error(`Upload failed with status ${xhr.status}`));
        }
      });

      xhr.addEventListener('error', () => {
        reject(new Error('Network error while uploading PDF'));
      });

      xhr.addEventListener('abort', () => {
        const abortErr = new Error('Upload cancelled');
        abortErr.name = 'AbortError';
        reject(abortErr);
      });

      xhr.open('POST', `${BASE_URL}/api/admin/exam-pdfs/upload`);
      const token = getAuthToken();
      if (token) {
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      }
      xhr.send(formData);
    });
  },

  updatePdf: async (
    id: number,
    payload: {
      title?: string;
      description?: string;
      status?: ExamPdfStatus;
      examCategoryId?: number;
      subcategoryId?: number;
    }
  ): Promise<ExamPdf> => {
    const res = await apiClient.put(`/api/admin/exam-pdfs/${id}`, payload);
    return res.data?.data;
  },

  replacePdfFile: async (id: number, file: File): Promise<ExamPdf> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await apiClient.post(`/api/admin/exam-pdfs/${id}/replace`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data?.data;
  },

  deletePdf: async (id: number): Promise<void> => {
    await apiClient.delete(`/api/admin/exam-pdfs/${id}`);
  },

  getViewUrl: (id: number): string => {
    const token = getAuthToken();
    const qs = token ? `?token=${encodeURIComponent(token)}` : '';
    return `${BASE_URL}/api/admin/exam-pdfs/${id}/view${qs}`;
  },

  getDownloadUrl: (id: number): string => {
    const token = getAuthToken();
    const qs = token ? `?token=${encodeURIComponent(token)}` : '';
    return `${BASE_URL}/api/admin/exam-pdfs/${id}/download${qs}`;
  },
};
