import React, { useState } from 'react';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

const processImage = (file: File, filter: string, brightness: number): Promise<Blob> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(img.src);
      const canvas = document.createElement('canvas');
      const maxDim = 1080;
      let width = img.width;
      let height = img.height;
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      let filterString = '';
      switch (filter) {
        case 'grayscale': filterString = 'grayscale(100%)'; break;
        case 'sepia': filterString = 'sepia(100%)'; break;
        case 'invert': filterString = 'invert(100%)'; break;
        case 'warm': filterString = 'sepia(30%) saturate(140%)'; break;
        case 'cool': filterString = 'hue-rotate(30deg) saturate(120%)'; break;
        default: filterString = '';
      }
      ctx.filter = `${filterString} brightness(${brightness}%)`.trim();
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob((blob) => {
        resolve(blob || file);
      }, 'image/jpeg', 0.85);
    };
    img.onerror = () => resolve(file);
  });
};

const CreatePost: React.FC = () => {
  const navigate = useNavigate();
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [filter, setFilter] = useState<string>('none');
  const [brightness, setBrightness] = useState<number>(100);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [hashtagInput, setHashtagInput] = useState<string>('');

  const getTagsList = () => {
    return hashtagInput
      .split(/[\s,]+/)
      .map(tag => tag.trim())
      .filter(tag => tag.length > 0)
      .map(tag => tag.startsWith('#') ? tag : `#${tag}`);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const filesArray = Array.from(e.target.files);
      setSelectedFiles(filesArray);

      const previewUrls = filesArray.map((file) => URL.createObjectURL(file));
      setPreviews(previewUrls);
    }
  };

  const formik = useFormik({
    initialValues: {
      caption: '',
      visibility: 'PUBLIC',
    },
    validationSchema: Yup.object({
      caption: Yup.string().required('Caption is required'),
      visibility: Yup.string().oneOf(['PUBLIC', 'FOLLOWERS', 'PRIVATE']).required('Visibility is required'),
    }),
    onSubmit: async (values) => {
      if (selectedFiles.length === 0) {
        setError('At least one photo or video is required.');
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const formData = new FormData();
        
        const tagsString = getTagsList().join(' ');
        const fullCaption = `${values.caption} ${tagsString}`.trim();

        // Append post DTO as JSON part
        formData.append('post', new Blob([JSON.stringify({
          caption: fullCaption,
          visibility: values.visibility
        })], { type: 'application/json' }));

        // Compress and filter images in parallel!
        const processedFiles = await Promise.all(
          selectedFiles.map(async (file) => {
            if (file.type.startsWith('image/')) {
              try {
                const blob = await processImage(file, filter, brightness);
                return new File([blob], file.name.substring(0, file.name.lastIndexOf('.')) + '.jpg', { type: 'image/jpeg' });
              } catch (e) {
                return file;
              }
            }
            return file;
          })
        );

        // Append files
        processedFiles.forEach((file) => {
          formData.append('files', file);
        });

        await api.post('/posts', formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        });

        sessionStorage.setItem('postCreatedSuccess', 'true');
        navigate('/');
      } catch (err: any) {
        setError(err.response?.data?.errorMessage || err.response?.data?.errMessage || err.response?.data?.message || 'Failed to create post');
      } finally {
        setLoading(false);
      }
    },
  });

  const getFilterStyle = () => {
    let filterString = '';
    switch (filter) {
      case 'grayscale': filterString = 'grayscale(100%)'; break;
      case 'sepia': filterString = 'sepia(100%)'; break;
      case 'invert': filterString = 'invert(100%)'; break;
      case 'warm': filterString = 'sepia(30%) saturate(140%)'; break;
      case 'cool': filterString = 'hue-rotate(30deg) saturate(120%)'; break;
      default: filterString = '';
    }
    return { filter: `${filterString} brightness(${brightness}%)` };
  };

  return (
    <div className="container mt-5" style={{ maxWidth: '600px' }}>
      <div className="ig-card p-4">
        <h3 className="fw-bold mb-4 text-center">Create a New Post</h3>

        {error && <div className="alert alert-danger" id="create-post-error">{error}</div>}

        <form onSubmit={formik.handleSubmit}>
          <div className="mb-4">
            <label htmlFor="files" className="form-label fw-semibold">Photos or Videos</label>
            <input
              id="files"
              type="file"
              multiple
              accept="image/*,video/*"
              className="ig-input form-control"
              onChange={handleFileChange}
            />
            <div className="form-text">You can select multiple photos/videos.</div>
          </div>

          {previews.length > 0 && (
            <div className="mb-4">
              <label className="form-label fw-semibold">Filter Preview</label>
              <div className="d-flex gap-2 overflow-auto pb-2">
                {['none', 'grayscale', 'sepia', 'invert', 'warm', 'cool'].map((f) => (
                  <button
                    key={f}
                    type="button"
                    className={`btn btn-sm ${filter === f ? 'btn-primary' : 'btn-outline-secondary'} text-capitalize`}
                    onClick={() => setFilter(f)}
                  >
                    {f}
                  </button>
                ))}
              </div>

              <div className="mb-3 mt-3">
                <label className="form-label fw-semibold">Brightness</label>
                <input
                  type="range"
                  className="form-range"
                  min="50"
                  max="150"
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                />
                <small className="text-muted">{brightness}%</small>
              </div>

              <div className="d-flex flex-wrap gap-2 justify-content-center mt-3 p-3 rounded-3" style={{ backgroundColor: 'var(--ig-input-bg)', border: '1px solid var(--ig-border)' }}>
                {previews.map((url, idx) => {
                  const file = selectedFiles[idx];
                  const isVideo = file?.type.startsWith('video/');
                  return isVideo ? (
                    <video
                      key={idx}
                      src={url}
                      controls
                      className="rounded"
                      style={{ maxWidth: '100%', maxHeight: '250px', ...getFilterStyle() }}
                    />
                  ) : (
                    <img
                      key={idx}
                      src={url}
                      alt="Preview"
                      className="rounded object-fit-cover"
                      style={{ width: '120px', height: '120px', ...getFilterStyle() }}
                    />
                  );
                })}
              </div>
            </div>
          )}

          <div className="mb-4">
            <label htmlFor="caption" className="form-label fw-semibold">Caption</label>
            <textarea
              id="caption"
              name="caption"
              rows={3}
              className={`ig-input form-control ${formik.touched.caption && formik.errors.caption ? 'is-invalid' : ''}`}
              placeholder="Write a caption..."
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              value={formik.values.caption}
            />
            {formik.touched.caption && formik.errors.caption ? (
              <div className="invalid-feedback">{formik.errors.caption}</div>
            ) : null}
          </div>

          <div className="mb-4">
            <label htmlFor="hashtags" className="form-label fw-semibold">Hashtags (Optional)</label>
            <input
              id="hashtags"
              type="text"
              className="ig-input form-control"
              placeholder="e.g. travel, nature, sunset (separate with spaces or commas)"
              value={hashtagInput}
              onChange={(e) => setHashtagInput(e.target.value)}
            />
            {getTagsList().length > 0 && (
              <div className="d-flex flex-wrap gap-2 mt-2 p-2 rounded-3" style={{ backgroundColor: 'var(--ig-input-bg)', border: '1px solid var(--ig-border)' }}>
                {getTagsList().map((tag, idx) => (
                  <span key={idx} className="badge bg-primary-subtle text-primary rounded-pill px-3 py-1.5 fw-bold text-lowercase">
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="mb-4">
            <label htmlFor="visibility" className="form-label fw-semibold">Privacy Settings</label>
            <select
              id="visibility"
              name="visibility"
              className="ig-input form-select"
              onChange={formik.handleChange}
              value={formik.values.visibility}
            >
              <option value="PUBLIC">Public</option>
              <option value="FOLLOWERS">Visible to Followers</option>
              <option value="PRIVATE">Private (Only Me)</option>
            </select>
          </div>

          <button
            type="submit"
            className="ig-btn-primary btn w-100 py-2 fw-bold"
            id="create-post-submit"
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                Publishing...
              </>
            ) : (
              'Share Post'
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default CreatePost;
