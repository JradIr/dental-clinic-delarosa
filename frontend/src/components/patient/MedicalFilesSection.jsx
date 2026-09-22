import { useRef, useState } from 'react';
import ErrorMessage from '../common/ErrorMessage';
import {
  useDeleteMedicalAttachment,
  useMyMedicalAttachments,
  useUploadMedicalAttachment,
} from '../../hooks/useMedicalAttachments';
import { formatDateTime, parseApiError } from '../../utils/formatters';
import { ButtonPending } from '../common/LoadingSpinner';

export default function MedicalFilesSection() {
  const fileInputRef = useRef(null);
  const [caption, setCaption] = useState('');
  const [error, setError] = useState('');
  const attachments = useMyMedicalAttachments();
  const uploadMutation = useUploadMedicalAttachment();
  const deleteMutation = useDeleteMedicalAttachment();

  const handleUpload = async (e) => {
    e.preventDefault();
    setError('');
    const file = fileInputRef.current?.files?.[0];
    if (!file) {
      setError('Choose a file to upload.');
      return;
    }
    const formData = new FormData();
    formData.append('file', file);
    if (caption.trim()) {
      formData.append('caption', caption.trim());
    }
    try {
      await uploadMutation.mutateAsync(formData);
      setCaption('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const handleDelete = async (id) => {
    setError('');
    try {
      await deleteMutation.mutateAsync(id);
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  return (
    <div className="card space-y-4">
      <div>
        <h3 className="font-semibold text-clinic-heading">Medical files</h3>
        <p className="text-sm text-clinic-subtle">
          Upload lab results, X-rays, or other medical documents (JPG, PNG, WebP, or PDF, max 5 MB).
        </p>
      </div>

      <ErrorMessage message={error} />

      <form className="space-y-3" onSubmit={handleUpload}>
        <label className="label">
          File
          <input
            ref={fileInputRef}
            type="file"
            className="input"
            accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
          />
        </label>
        <label className="label">
          Caption (optional)
          <input
            className="input"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="e.g. Panoramic X-ray, March 2026"
          />
        </label>
        <button type="submit" className="btn-primary btn-sm" disabled={uploadMutation.isPending}>
          <ButtonPending pending={uploadMutation.isPending} pendingLabel="Uploading…">
            Upload file
          </ButtonPending>
        </button>
      </form>

      {attachments.isLoading ? (
        <p className="text-sm text-clinic-subtle">Loading files…</p>
      ) : attachments.isError ? (
        <ErrorMessage message={parseApiError(attachments.error)} />
      ) : attachments.data?.length ? (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-[var(--color-border)]">
          {attachments.data.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="font-medium text-clinic-heading">
                  {item.caption || item.original_filename || `File #${item.id}`}
                </p>
                <p className="text-xs text-clinic-subtle">{formatDateTime(item.created_at)}</p>
              </div>
              <div className="flex gap-2">
                {item.file_url && (
                  <a
                    href={item.file_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-outline btn-sm"
                  >
                    {item.is_pdf ? 'View PDF' : 'View'}
                  </a>
                )}
                <button
                  type="button"
                  className="btn-ghost btn-sm text-red-600"
                  disabled={deleteMutation.isPending}
                  onClick={() => handleDelete(item.id)}
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-clinic-subtle">No medical files uploaded yet.</p>
      )}
    </div>
  );
}
