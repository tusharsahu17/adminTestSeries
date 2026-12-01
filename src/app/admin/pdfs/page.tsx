'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Download,
  Edit,
  ExternalLink,
  Eye,
  FileQuestion,
  FileText,
  Folder,
  FolderPlus,
  Loader2,
  Plus,
  RefreshCcw,
  Replace,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import AdminModal from '../../../components/admin/AdminModal';
import { examPdfService } from '../../../services/admin/examPdfService';
import type {
  ExamCategory,
  ExamCategoryStatus,
  ExamPdf,
  ExamPdfPagination,
  ExamPdfStatus,
  PdfSubcategory,
  UploadQueueItem,
} from '../../../types/admin/examPdf';
import { formatBytes, formatDateTime, getErrorMessage } from '../../../utils/formatters';

const MAX_PDF_MB = Number(process.env.NEXT_PUBLIC_MAX_PDF_SIZE_MB || 25);
const MAX_PDF_BYTES = MAX_PDF_MB * 1024 * 1024;
const PAGE_SIZE = 10;

export default function AdminPdfManagementPage() {
  const [categories, setCategories] = useState<ExamCategory[]>([]);
  const [subcategories, setSubcategories] = useState<PdfSubcategory[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<number | null>(null);

  const [pdfs, setPdfs] = useState<ExamPdf[]>([]);
  const [pagination, setPagination] = useState<ExamPdfPagination>({
    total: 0,
    page: 1,
    limit: PAGE_SIZE,
    totalPages: 1,
  });

  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingPdfs, setLoadingPdfs] = useState(false);
  const [actionMessage, setActionMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Filters & sorting
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'uploaded_at' | 'title' | 'file_size'>('uploaded_at');
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('DESC');
  const [currentPage, setCurrentPage] = useState(1);

  // Multi-file upload queue
  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([]);
  const [isUploadingAll, setIsUploadingAll] = useState(false);
  const [uploadDescription, setUploadDescription] = useState('');
  const [uploadStatus, setUploadStatus] = useState<ExamPdfStatus>('published');
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Category modal
  const [categoryModal, setCategoryModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    target: ExamCategory | null;
  }>({ open: false, mode: 'create', target: null });
  const [categoryForm, setCategoryForm] = useState<{
    name: string;
    description: string;
    status: ExamCategoryStatus;
  }>({ name: '', description: '', status: 'active' });
  const [savingCategory, setSavingCategory] = useState(false);

  // Edit PDF details modal
  const [editPdfTarget, setEditPdfTarget] = useState<ExamPdf | null>(null);
  const [editPdfForm, setEditPdfForm] = useState<{
    title: string;
    description: string;
    status: ExamPdfStatus;
  }>({ title: '', description: '', status: 'published' });
  const [savingPdf, setSavingPdf] = useState(false);

  // Replace PDF modal
  const [replaceTarget, setReplaceTarget] = useState<ExamPdf | null>(null);
  const [replaceFile, setReplaceFile] = useState<File | null>(null);
  const [replacingPdf, setReplacingPdf] = useState(false);
  const replaceInputRef = useRef<HTMLInputElement>(null);

  // Preview modal
  const [previewPdf, setPreviewPdf] = useState<ExamPdf | null>(null);

  // Delete confirmation modal
  const [deleteConfirm, setDeleteConfirm] = useState<{
    type: 'category' | 'pdf';
    id: number;
    label: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    setActionMessage({ type, text });
    setTimeout(() => {
      setActionMessage((curr) => (curr?.text === text ? null : curr));
    }, 5000);
  }, []);

  const loadCategoriesAndSubcategories = useCallback(async () => {
    try {
      const [cats, subs] = await Promise.all([
        examPdfService.getCategories(),
        examPdfService.getSubcategories(),
      ]);
      setCategories(cats);
      setSubcategories(subs);

      setSelectedCategoryId((prev) => {
        if (prev && cats.some((c) => c.id === prev)) return prev;
        return cats.length > 0 ? cats[0].id : null;
      });
      setSelectedSubcategoryId((prev) => {
        if (prev && subs.some((s) => s.id === prev)) return prev;
        return subs.length > 0 ? subs[0].id : null;
      });
    } catch (err) {
      notify('error', getErrorMessage(err));
    } finally {
      setLoadingInit(false);
    }
  }, [notify]);

  const loadPdfs = useCallback(async () => {
    if (!selectedCategoryId || !selectedSubcategoryId) {
      setPdfs([]);
      setPagination({ total: 0, page: 1, limit: PAGE_SIZE, totalPages: 1 });
      return;
    }

    setLoadingPdfs(true);
    try {
      const res = await examPdfService.getPdfs({
        categoryId: selectedCategoryId,
        subcategoryId: selectedSubcategoryId,
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        search: searchTerm.trim() || undefined,
        sortBy,
        order: sortOrder,
        page: currentPage,
        limit: PAGE_SIZE,
      });
      setPdfs(res.pdfs);
      setPagination(res.pagination);
    } catch (err) {
      notify('error', getErrorMessage(err));
    } finally {
      setLoadingPdfs(false);
    }
  }, [
    selectedCategoryId,
    selectedSubcategoryId,
    statusFilter,
    searchTerm,
    sortBy,
    sortOrder,
    currentPage,
    notify,
  ]);

  useEffect(() => {
    void loadCategoriesAndSubcategories();
  }, [loadCategoriesAndSubcategories]);

  useEffect(() => {
    void loadPdfs();
  }, [loadPdfs]);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId) || null,
    [categories, selectedCategoryId]
  );

  const selectedSubcategory = useMemo(
    () => subcategories.find((s) => s.id === selectedSubcategoryId) || null,
    [subcategories, selectedSubcategoryId]
  );

  const getSubcategoryCount = (sub: PdfSubcategory): number => {
    if (!selectedCategory) return 0;
    return sub.slug === 'notes'
      ? selectedCategory.notesCount
      : selectedCategory.questionPapersCount;
  };

  // File selection & validation
  const addFilesToQueue = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (!incoming.length) return;

    const errors: string[] = [];
    const newItems: UploadQueueItem[] = [];

    for (const file of incoming) {
      const isPdfExt = file.name.toLowerCase().endsWith('.pdf');
      const isPdfMime =
        file.type === 'application/pdf' || file.type === 'application/x-pdf' || file.type === '';
      if (!isPdfExt || !isPdfMime) {
        errors.push(`"${file.name}" is not a PDF file.`);
        continue;
      }

      if (file.size > MAX_PDF_BYTES) {
        errors.push(`"${file.name}" exceeds the ${MAX_PDF_MB}MB limit.`);
        continue;
      }

      const alreadyQueued = uploadQueue.some(
        (q) =>
          q.status !== 'cancelled' &&
          q.status !== 'error' &&
          q.file.name.toLowerCase() === file.name.toLowerCase() &&
          q.file.size === file.size
      );
      if (alreadyQueued) {
        errors.push(`"${file.name}" is already in the upload queue.`);
        continue;
      }

      const defaultTitle = file.name.replace(/\.pdf$/i, '');
      newItems.push({
        localId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        title: defaultTitle,
        status: 'pending',
        progress: 0,
      });
    }

    if (errors.length > 0) {
      notify('error', errors.join(' '));
    }
    if (newItems.length > 0) {
      setUploadQueue((prev) => [...prev, ...newItems]);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFilesToQueue(e.dataTransfer.files);
    }
  };

  const handleUploadAll = async () => {
    if (!selectedCategoryId || !selectedSubcategoryId) {
      notify('error', 'Please select an exam category and subcategory first.');
      return;
    }

    const pendingItems = uploadQueue.filter(
      (item) => item.status === 'pending' || item.status === 'error'
    );
    if (pendingItems.length === 0) return;

    setIsUploadingAll(true);
    let successCount = 0;

    for (const item of pendingItems) {
      setUploadQueue((prev) =>
        prev.map((q) =>
          q.localId === item.localId ? { ...q, status: 'uploading', progress: 0, error: undefined } : q
        )
      );

      try {
        await examPdfService.uploadSingleWithProgress(
          {
            file: item.file,
            title: item.title || item.file.name.replace(/\.pdf$/i, ''),
            examCategoryId: selectedCategoryId,
            subcategoryId: selectedSubcategoryId,
            description: uploadDescription,
            status: uploadStatus,
          },
          (percent) => {
            setUploadQueue((prev) =>
              prev.map((q) => (q.localId === item.localId ? { ...q, progress: percent } : q))
            );
          },
          (abortFn) => {
            setUploadQueue((prev) =>
              prev.map((q) => (q.localId === item.localId ? { ...q, abort: abortFn } : q))
            );
          }
        );

        successCount += 1;
        setUploadQueue((prev) =>
          prev.map((q) =>
            q.localId === item.localId ? { ...q, status: 'success', progress: 100 } : q
          )
        );
      } catch (err: unknown) {
        const isCancelled = err instanceof Error && err.name === 'AbortError';
        setUploadQueue((prev) =>
          prev.map((q) =>
            q.localId === item.localId
              ? {
                  ...q,
                  status: isCancelled ? 'cancelled' : 'error',
                  error: isCancelled ? 'Cancelled by admin' : getErrorMessage(err),
                }
              : q
          )
        );
      }
    }

    setIsUploadingAll(false);
    if (successCount > 0) {
      notify(
        'success',
        `Uploaded ${successCount} PDF(s) to ${selectedCategory?.name} → ${selectedSubcategory?.name}.`
      );
      setUploadDescription('');
      await Promise.all([loadCategoriesAndSubcategories(), loadPdfs()]);
    }
  };

  const handleCancelUploadItem = (item: UploadQueueItem) => {
    if (item.status === 'uploading' && item.abort) {
      item.abort();
    } else {
      setUploadQueue((prev) => prev.filter((q) => q.localId !== item.localId));
    }
  };

  // Category CRUD
  const openCreateCategory = () => {
    setCategoryForm({ name: '', description: '', status: 'active' });
    setCategoryModal({ open: true, mode: 'create', target: null });
  };

  const openEditCategory = (cat: ExamCategory) => {
    setCategoryForm({
      name: cat.name,
      description: cat.description || '',
      status: cat.status,
    });
    setCategoryModal({ open: true, mode: 'edit', target: cat });
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryForm.name.trim()) {
      notify('error', 'Exam category name is required.');
      return;
    }

    setSavingCategory(true);
    try {
      if (categoryModal.mode === 'create') {
        const created = await examPdfService.createCategory(categoryForm);
        notify('success', `Exam category "${created.name}" created.`);
        setSelectedCategoryId(created.id);
      } else if (categoryModal.target) {
        const updated = await examPdfService.updateCategory(categoryModal.target.id, categoryForm);
        notify('success', `Exam category "${updated.name}" updated.`);
      }
      setCategoryModal({ open: false, mode: 'create', target: null });
      await loadCategoriesAndSubcategories();
    } catch (err) {
      notify('error', getErrorMessage(err));
    } finally {
      setSavingCategory(false);
    }
  };

  // Edit PDF details
  const openEditPdf = (pdf: ExamPdf) => {
    setEditPdfTarget(pdf);
    setEditPdfForm({
      title: pdf.title,
      description: pdf.description || '',
      status: pdf.status,
    });
  };

  const handleSavePdf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPdfTarget || !editPdfForm.title.trim()) {
      notify('error', 'PDF title is required.');
      return;
    }
    setSavingPdf(true);
    try {
      await examPdfService.updatePdf(editPdfTarget.id, editPdfForm);
      notify('success', 'PDF details updated.');
      setEditPdfTarget(null);
      await loadPdfs();
    } catch (err) {
      notify('error', getErrorMessage(err));
    } finally {
      setSavingPdf(false);
    }
  };

  // Replace PDF
  const handleReplacePdf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replaceTarget || !replaceFile) return;
    if (!replaceFile.name.toLowerCase().endsWith('.pdf')) {
      notify('error', 'Only PDF files are allowed.');
      return;
    }
    if (replaceFile.size > MAX_PDF_BYTES) {
      notify('error', `File exceeds ${MAX_PDF_MB}MB limit.`);
      return;
    }

    setReplacingPdf(true);
    try {
      await examPdfService.replacePdfFile(replaceTarget.id, replaceFile);
      notify('success', `Replaced PDF file for "${replaceTarget.title}".`);
      setReplaceTarget(null);
      setReplaceFile(null);
      await loadPdfs();
    } catch (err) {
      notify('error', getErrorMessage(err));
    } finally {
      setReplacingPdf(false);
    }
  };

  // Delete PDF or Category
  const handleConfirmDelete = async () => {
    if (!deleteConfirm) return;
    setDeleting(true);
    try {
      if (deleteConfirm.type === 'category') {
        await examPdfService.deleteCategory(deleteConfirm.id);
        notify('success', `Deleted exam category "${deleteConfirm.label}" and all its PDFs.`);
        if (selectedCategoryId === deleteConfirm.id) {
          setSelectedCategoryId(null);
        }
        await loadCategoriesAndSubcategories();
      } else {
        await examPdfService.deletePdf(deleteConfirm.id);
        notify('success', `Deleted PDF "${deleteConfirm.label}".`);
        await Promise.all([loadCategoriesAndSubcategories(), loadPdfs()]);
      }
      setDeleteConfirm(null);
    } catch (err) {
      notify('error', getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  if (loadingInit) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">PDF Management</h1>
          <p className="text-sm text-gray-500 mt-1">
            Organize exam-wise PDFs into predefined <strong>Notes</strong> and{' '}
            <strong>Question Papers</strong> subcategories.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              void loadCategoriesAndSubcategories();
              void loadPdfs();
            }}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            <RefreshCcw className="w-4 h-4" />
            Refresh
          </button>
          <button
            onClick={openCreateCategory}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 shadow-sm"
          >
            <FolderPlus className="w-4 h-4" />
            Add Exam Category
          </button>
        </div>
      </header>

      {/* Notification Banner */}
      {actionMessage && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm ${
            actionMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {actionMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{actionMessage.text}</span>
          </div>
          <button onClick={() => setActionMessage(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* A. Exam / Category Selection */}
      <section className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
            <Folder className="w-5 h-5 text-indigo-600" />
            1. Select Exam Category
          </h2>
          <span className="text-xs text-gray-500">{categories.length} exam categories</span>
        </div>

        {categories.length === 0 ? (
          <div className="text-center py-8 border-2 border-dashed border-gray-200 rounded-xl">
            <Folder className="w-10 h-10 text-gray-300 mx-auto mb-2" />
            <p className="text-sm text-gray-600 mb-3">
              No exam categories yet. Create categories like SSC, Railway, Banking, or UPSC.
            </p>
            <button
              onClick={openCreateCategory}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700"
            >
              <Plus className="w-4 h-4" />
              Create First Exam Category
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {categories.map((cat) => {
              const isSelected = cat.id === selectedCategoryId;
              return (
                <div
                  key={cat.id}
                  onClick={() => {
                    setSelectedCategoryId(cat.id);
                    setCurrentPage(1);
                  }}
                  className={`group relative cursor-pointer rounded-xl border p-4 transition-all ${
                    isSelected
                      ? 'border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-100'
                      : 'border-gray-200 bg-white hover:border-indigo-300 hover:bg-gray-50/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-gray-900 truncate">{cat.name}</h3>
                        {cat.status === 'inactive' && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-200 text-gray-700 font-medium">
                            Inactive
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        Notes: <strong>{cat.notesCount}</strong> · Papers:{' '}
                        <strong>{cat.questionPapersCount}</strong>
                      </p>
                    </div>
                    <div
                      className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => openEditCategory(cat)}
                        title="Edit Category"
                        className="p-1 text-gray-500 hover:text-indigo-600 rounded"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() =>
                          setDeleteConfirm({
                            type: 'category',
                            id: cat.id,
                            label: cat.name,
                          })
                        }
                        title="Delete Category"
                        className="p-1 text-gray-500 hover:text-red-600 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {selectedCategory && (
        <>
          {/* B. Subcategory Selection */}
          <section className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-semibold text-gray-900">
                  2. Subcategories for <span className="text-indigo-600">{selectedCategory.name}</span>
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Notes and Question Papers are automatically available for every exam category.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              {subcategories.map((sub) => {
                const isSelected = sub.id === selectedSubcategoryId;
                const Icon = sub.slug === 'notes' ? BookOpen : FileQuestion;
                const count = getSubcategoryCount(sub);
                return (
                  <button
                    key={sub.id}
                    onClick={() => {
                      setSelectedSubcategoryId(sub.id);
                      setCurrentPage(1);
                    }}
                    className={`flex items-center gap-2.5 px-5 py-3 rounded-xl border text-sm font-medium transition-all ${
                      isSelected
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{sub.name}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-700'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* C. Upload Multiple PDFs */}
          {selectedSubcategory && (
            <section className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                  <Upload className="w-5 h-5 text-indigo-600" />
                  3. Upload PDFs to {selectedCategory.name} → {selectedSubcategory.name}
                </h2>
                <span className="text-xs text-gray-500">
                  PDF only · Max {MAX_PDF_MB}MB per file
                </span>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`cursor-pointer border-2 border-dashed rounded-xl p-6 text-center transition-colors ${
                  dragActive
                    ? 'border-indigo-500 bg-indigo-50'
                    : 'border-gray-300 hover:border-indigo-400 hover:bg-gray-50'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) {
                      addFilesToQueue(e.target.files);
                      e.target.value = '';
                    }
                  }}
                />
                <Upload className="w-8 h-8 text-indigo-500 mx-auto mb-2" />
                <p className="text-sm font-medium text-gray-800">
                  Drag and drop multiple PDF files here, or click to browse
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  All selected files will be uploaded to{' '}
                  <strong>
                    {selectedCategory.name} → {selectedSubcategory.name}
                  </strong>
                </p>
              </div>

              {uploadQueue.length > 0 && (
                <div className="space-y-3 border border-gray-200 rounded-xl p-4 bg-gray-50/50">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        Default Description (optional)
                      </label>
                      <input
                        type="text"
                        value={uploadDescription}
                        onChange={(e) => setUploadDescription(e.target.value)}
                        placeholder="e.g. Official study material"
                        className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        Publish Status
                      </label>
                      <select
                        value={uploadStatus}
                        onChange={(e) => setUploadStatus(e.target.value as ExamPdfStatus)}
                        className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white"
                      >
                        <option value="published">Published (Visible to Students)</option>
                        <option value="draft">Draft (Admin Only)</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {uploadQueue.map((item, idx) => (
                      <div
                        key={item.localId}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-gray-200 rounded-lg p-3"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <span className="text-xs font-semibold text-gray-400 w-5">
                            {idx + 1}.
                          </span>
                          <FileText className="w-5 h-5 text-red-500 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <input
                              type="text"
                              value={item.title}
                              disabled={item.status === 'uploading' || item.status === 'success'}
                              onChange={(e) =>
                                setUploadQueue((prev) =>
                                  prev.map((q) =>
                                    q.localId === item.localId ? { ...q, title: e.target.value } : q
                                  )
                                )
                              }
                              className="w-full text-sm font-medium text-gray-900 border-b border-transparent focus:border-indigo-500 focus:outline-none bg-transparent"
                            />
                            <div className="text-xs text-gray-500 flex items-center gap-2 mt-0.5">
                              <span className="truncate">{item.file.name}</span>
                              <span>·</span>
                              <span>{formatBytes(item.file.size)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          {item.status === 'uploading' && (
                            <div className="w-28">
                              <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-indigo-600 transition-all"
                                  style={{ width: `${item.progress}%` }}
                                />
                              </div>
                              <span className="text-[11px] text-indigo-600 font-medium">
                                {item.progress}%
                              </span>
                            </div>
                          )}

                          {item.status === 'success' && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-1 rounded">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Uploaded
                            </span>
                          )}

                          {item.status === 'error' && (
                            <span
                              className="text-xs text-red-600 max-w-[200px] truncate"
                              title={item.error}
                            >
                              {item.error}
                            </span>
                          )}

                          {item.status === 'cancelled' && (
                            <span className="text-xs text-gray-500">Cancelled</span>
                          )}

                          {item.status !== 'success' && (
                            <button
                              onClick={() => handleCancelUploadItem(item)}
                              title={item.status === 'uploading' ? 'Cancel upload' : 'Remove'}
                              className="p-1.5 text-gray-400 hover:text-red-600 rounded"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      disabled={isUploadingAll}
                      onClick={() => setUploadQueue([])}
                      className="text-xs text-gray-600 hover:text-gray-900 disabled:opacity-50"
                    >
                      Clear Queue
                    </button>
                    <button
                      type="button"
                      disabled={
                        isUploadingAll ||
                        uploadQueue.every((q) => q.status === 'success' || q.status === 'cancelled')
                      }
                      onClick={handleUploadAll}
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {isUploadingAll ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Uploading...
                        </>
                      ) : (
                        <>
                          <Upload className="w-4 h-4" />
                          Upload All PDFs
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* D. PDF Listing */}
          <section className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-gray-900">
                4. Uploaded PDFs — {selectedCategory.name} → {selectedSubcategory?.name} (
                {pagination.total})
              </h2>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="Search PDFs..."
                    className="pl-9 pr-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg bg-white"
                >
                  <option value="ALL">All Status</option>
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                  <option value="inactive">Inactive</option>
                </select>

                <select
                  value={`${sortBy}:${sortOrder}`}
                  onChange={(e) => {
                    const [field, ord] = e.target.value.split(':');
                    setSortBy(field as 'uploaded_at' | 'title' | 'file_size');
                    setSortOrder(ord as 'ASC' | 'DESC');
                    setCurrentPage(1);
                  }}
                  className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg bg-white"
                >
                  <option value="uploaded_at:DESC">Newest First</option>
                  <option value="uploaded_at:ASC">Oldest First</option>
                  <option value="title:ASC">Name (A–Z)</option>
                  <option value="title:DESC">Name (Z–A)</option>
                  <option value="file_size:DESC">Size (Largest)</option>
                </select>
              </div>
            </div>

            {loadingPdfs ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
              </div>
            ) : pdfs.length === 0 ? (
              <div className="text-center py-12 border border-dashed border-gray-200 rounded-xl">
                <FileText className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                <p className="text-sm text-gray-500">
                  No PDFs found under {selectedCategory.name} → {selectedSubcategory?.name}.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase">
                      <th className="py-3 px-3">PDF Document</th>
                      <th className="py-3 px-3">Size</th>
                      <th className="py-3 px-3">Uploaded</th>
                      <th className="py-3 px-3">Last Updated</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-sm">
                    {pdfs.map((pdf) => (
                      <tr key={pdf.id} className="hover:bg-gray-50/70">
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                              <FileText className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-medium text-gray-900 truncate max-w-xs">
                                {pdf.title}
                              </div>
                              <div className="text-xs text-gray-500 truncate max-w-xs">
                                {pdf.originalName}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-gray-600 whitespace-nowrap">
                          {formatBytes(pdf.fileSize)}
                        </td>
                        <td className="py-3 px-3 text-gray-600 whitespace-nowrap text-xs">
                          {formatDateTime(pdf.uploadedAt)}
                        </td>
                        <td className="py-3 px-3 text-gray-600 whitespace-nowrap text-xs">
                          {formatDateTime(pdf.updatedAt)}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                              pdf.status === 'published'
                                ? 'bg-emerald-50 text-emerald-700'
                                : pdf.status === 'draft'
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-gray-100 text-gray-600'
                            }`}
                          >
                            {pdf.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => setPreviewPdf(pdf)}
                              title="View PDF"
                              className="p-1.5 text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <a
                              href={examPdfService.getDownloadUrl(pdf.id)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Download PDF"
                              className="p-1.5 text-gray-600 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg"
                            >
                              <Download className="w-4 h-4" />
                            </a>
                            <button
                              onClick={() => openEditPdf(pdf)}
                              title="Edit Details"
                              className="p-1.5 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => {
                                setReplaceTarget(pdf);
                                setReplaceFile(null);
                              }}
                              title="Replace PDF"
                              className="p-1.5 text-gray-600 hover:text-amber-600 hover:bg-amber-50 rounded-lg"
                            >
                              <Replace className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() =>
                                setDeleteConfirm({
                                  type: 'pdf',
                                  id: pdf.id,
                                  label: pdf.title,
                                })
                              }
                              title="Delete PDF"
                              className="p-1.5 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between pt-3 border-t border-gray-100 text-sm">
                <span className="text-gray-500">
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1 rounded border border-gray-200 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    disabled={currentPage >= pagination.totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(pagination.totalPages, p + 1))}
                    className="px-3 py-1 rounded border border-gray-200 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </section>
        </>
      )}

      {/* Category Create / Edit Modal */}
      <AdminModal
        open={categoryModal.open}
        onClose={() => setCategoryModal({ open: false, mode: 'create', target: null })}
        title={categoryModal.mode === 'create' ? 'Add Exam Category' : 'Edit Exam Category'}
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Exam Category Name *
            </label>
            <input
              type="text"
              required
              value={categoryForm.name}
              onChange={(e) => setCategoryForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. SSC, Railway, Banking, UPSC"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={categoryForm.description}
              onChange={(e) => setCategoryForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Optional description"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
            <select
              value={categoryForm.status}
              onChange={(e) =>
                setCategoryForm((f) => ({ ...f, status: e.target.value as ExamCategoryStatus }))
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCategoryModal({ open: false, mode: 'create', target: null })}
              className="px-4 py-2 text-sm border border-gray-200 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingCategory}
              className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
            >
              {savingCategory ? 'Saving...' : 'Save Category'}
            </button>
          </div>
        </form>
      </AdminModal>

      {/* Edit PDF Details Modal */}
      <AdminModal
        open={Boolean(editPdfTarget)}
        onClose={() => setEditPdfTarget(null)}
        title="Edit PDF Details"
      >
        <form onSubmit={handleSavePdf} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
            <input
              type="text"
              required
              value={editPdfForm.title}
              onChange={(e) => setEditPdfForm((f) => ({ ...f, title: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={editPdfForm.description}
              onChange={(e) => setEditPdfForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
            <select
              value={editPdfForm.status}
              onChange={(e) =>
                setEditPdfForm((f) => ({ ...f, status: e.target.value as ExamPdfStatus }))
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            >
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditPdfTarget(null)}
              className="px-4 py-2 text-sm border border-gray-200 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingPdf}
              className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
            >
              {savingPdf ? 'Saving...' : 'Update PDF'}
            </button>
          </div>
        </form>
      </AdminModal>

      {/* Replace PDF File Modal */}
      <AdminModal
        open={Boolean(replaceTarget)}
        onClose={() => {
          setReplaceTarget(null);
          setReplaceFile(null);
        }}
        title={`Replace PDF: ${replaceTarget?.title || ''}`}
      >
        <form onSubmit={handleReplacePdf} className="space-y-4">
          <p className="text-xs text-gray-500">
            Upload a new PDF file to replace the existing document while preserving its title,
            description, category, and subcategory.
          </p>
          <div
            onClick={() => replaceInputRef.current?.click()}
            className="cursor-pointer border-2 border-dashed border-gray-300 rounded-xl p-6 text-center hover:border-indigo-400"
          >
            <input
              ref={replaceInputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={(e) => setReplaceFile(e.target.files?.[0] || null)}
            />
            <Upload className="w-6 h-6 text-indigo-500 mx-auto mb-2" />
            <p className="text-sm text-gray-700">
              {replaceFile ? replaceFile.name : 'Click to select replacement PDF'}
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setReplaceTarget(null);
                setReplaceFile(null);
              }}
              className="px-4 py-2 text-sm border border-gray-200 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!replaceFile || replacingPdf}
              className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
            >
              {replacingPdf ? 'Replacing...' : 'Replace File'}
            </button>
          </div>
        </form>
      </AdminModal>

      {/* PDF Preview Modal */}
      <AdminModal
        open={Boolean(previewPdf)}
        onClose={() => setPreviewPdf(null)}
        title={previewPdf?.title || 'PDF Preview'}
      >
        {previewPdf && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>
                {previewPdf.categoryName} → {previewPdf.subcategoryName}
              </span>
              <a
                href={examPdfService.getViewUrl(previewPdf.id)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-medium"
              >
                Open in New Tab
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <iframe
              src={examPdfService.getViewUrl(previewPdf.id)}
              className="w-full h-[65vh] rounded-lg border border-gray-200"
              title={previewPdf.title}
            />
          </div>
        )}
      </AdminModal>

      {/* Delete Confirmation Modal */}
      <AdminModal
        open={Boolean(deleteConfirm)}
        onClose={() => setDeleteConfirm(null)}
        title={`Delete ${deleteConfirm?.type === 'category' ? 'Exam Category' : 'PDF'}`}
      >
        {deleteConfirm && (
          <div className="space-y-4">
            <p className="text-sm text-gray-700">
              Are you sure you want to delete <strong>{deleteConfirm.label}</strong>?
              {deleteConfirm.type === 'category' &&
                ' This will also permanently delete all PDFs inside Notes and Question Papers for this category.'}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 text-sm border border-gray-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
}
