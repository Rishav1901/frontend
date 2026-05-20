import React, { useState } from 'react';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import Button from './Button';

const processImage = (file: File, filter: string, brightness: number, aspectRatio: string): Promise<Blob> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(img.src);
      const canvas = document.createElement('canvas');
      
      let sw = img.width;
      let sh = img.height;
      let sx = 0;
      let sy = 0;

      if (aspectRatio !== 'original') {
        let targetRatio = 1;
        if (aspectRatio === '1:1') targetRatio = 1;
        else if (aspectRatio === '4:5') targetRatio = 4 / 5;
        else if (aspectRatio === '16:9') targetRatio = 16 / 9;

        const currentRatio = img.width / img.height;
        if (currentRatio > targetRatio) {
          sw = img.height * targetRatio;
          sh = img.height;
          sx = (img.width - sw) / 2;
          sy = 0;
        } else {
          sw = img.width;
          sh = img.width / targetRatio;
          sx = 0;
          sy = (img.height - sh) / 2;
        }
      }

      const maxDim = 1080;
      let width = sw;
      let height = sh;
      if (sw > sh) {
        width = Math.min(sw, maxDim);
        height = Math.round(width * (sh / sw));
      } else {
        height = Math.min(sh, maxDim);
        width = Math.round(height * (sw / sh));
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
      if ('filter' in ctx) {
        try {
          ctx.filter = `${filterString} brightness(${brightness}%)`.trim();
        } catch (e) {
          console.warn('Canvas filter is not supported:', e);
        }
      }
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);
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
  const [aspectRatio, setAspectRatio] = useState<'original' | '1:1' | '4:5' | '16:9'>('original');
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

  const resetFiles = () => {
    setSelectedFiles([]);
    setPreviews([]);
    setFilter('none');
    setBrightness(100);
    setAspectRatio('original');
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

        formData.append('post', new Blob([JSON.stringify({
          caption: fullCaption,
          visibility: values.visibility
        })], { type: 'application/json' }));

        const processedFiles = await Promise.all(
          selectedFiles.map(async (file) => {
            if (file?.type?.startsWith('image/')) {
              try {
                const blob = await processImage(file, filter, brightness, aspectRatio);
                const dotIndex = file.name.lastIndexOf('.');
                const baseName = dotIndex !== -1 ? file.name.substring(0, dotIndex) : file.name;
                return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
              } catch (e) {
                return file;
              }
            }
            return file;
          })
        );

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
    <div className="container mt-4" style={{ maxWidth: '850px' }}>
      <div className="ig-card p-4">
        <h4 className="fw-bold mb-4 text-center">Create a New Post</h4>

        {(error || (formik.submitCount > 0 && !formik.isValid)) && (
          <div className="alert alert-danger" id="create-post-error">
            {error || Object.values(formik.errors).join(', ')}
          </div>
        )}

        {previews.length === 0 ? (
          
          <div 
            className="d-flex flex-column align-items-center justify-content-center border border-2 border-dashed rounded-4 p-5 text-center transition-opacity"
            style={{ minHeight: '380px', borderColor: 'var(--ig-border)', backgroundColor: 'var(--ig-input-bg)' }}
          >
            <i className="bi bi-images fs-1 text-gradient mb-3" />
            <h5 className="fw-bold mb-2">Select photos and videos here</h5>
            <p className="text-muted small mb-4">Choose multiple files from your computer</p>
            <label htmlFor="files" className="ig-btn-primary btn px-4 cursor-pointer">
              Select Files
            </label>
            <input
              id="files"
              type="file"
              multiple
              accept="image/*,video/*"
              style={{
                position: 'absolute',
                width: '1px',
                height: '1px',
                padding: '0',
                margin: '-1px',
                overflow: 'hidden',
                clip: 'rect(0, 0, 0, 0)',
                border: '0',
                opacity: 0
              }}
              onChange={handleFileChange}
            />
          </div>
        ) : (
          
          <form onSubmit={formik.handleSubmit}>
            <div className="row g-4">
              {}
              <div className="col-12 col-md-6">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="fw-semibold text-muted small">Media Preview</span>
                  <button type="button" className="btn btn-link btn-sm text-danger text-decoration-none fw-bold p-0" onClick={resetFiles}>
                    Clear Media
                  </button>
                </div>

                <div 
                  className="d-flex flex-wrap gap-3 justify-content-center p-3 rounded-4" 
                  style={{ backgroundColor: 'var(--ig-input-bg)', border: '1px solid var(--ig-border)', minHeight: '220px' }}
                >
                  {previews.map((url, idx) => {
                    const file = selectedFiles[idx];
                    const isVideo = file?.type?.startsWith('video/') || false;
                    return (
                      <div 
                        key={idx} 
                        className="position-relative overflow-hidden rounded-3 shadow-sm d-flex align-items-center justify-content-center" 
                        style={{ 
                          width: isVideo ? '100%' : '140px', 
                          height: isVideo ? 'auto' : '140px',
                          backgroundColor: '#000',
                          aspectRatio: (isVideo || aspectRatio === 'original') ? 'auto' : (aspectRatio === '1:1' ? '1/1' : aspectRatio === '4:5' ? '4/5' : '16/9')
                        }}
                      >
                        {isVideo ? (
                          <video
                            src={url}
                            controls
                            className="w-100 h-auto rounded-3"
                            style={getFilterStyle()}
                          />
                        ) : (
                          <img
                            src={url}
                            alt="Preview"
                            className="w-100 h-100"
                            style={{ 
                              objectFit: aspectRatio === 'original' ? 'contain' : 'cover', 
                              ...getFilterStyle() 
                            }}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Filter and brightness options */}
                <div className="mt-4 pt-2">
                  <div className="mb-3">
                    <label className="form-label fw-bold small text-muted mb-2">Crop / Aspect Ratio</label>
                    <div className="d-flex gap-2">
                      {(['original', '1:1', '4:5', '16:9'] as const).map((ratio) => (
                        <button
                          key={ratio}
                          type="button"
                          className={`btn btn-sm px-3 rounded-pill fw-bold text-uppercase ${aspectRatio === ratio ? 'ig-btn-primary btn-primary' : 'ig-btn-outline btn-outline-secondary'}`}
                          onClick={() => setAspectRatio(ratio)}
                          style={{ fontSize: '0.8rem' }}
                        >
                          {ratio}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="form-label fw-bold small text-muted mb-2">Select Filter</label>
                  <div className="d-flex gap-2 overflow-auto pb-2" style={{ scrollbarWidth: 'thin' }}>
                    {['none', 'grayscale', 'sepia', 'invert', 'warm', 'cool'].map((f) => (
                      <button
                        key={f}
                        type="button"
                        className={`btn btn-sm px-3 rounded-pill fw-bold text-capitalize ${filter === f ? 'ig-btn-primary btn-primary' : 'ig-btn-outline btn-outline-secondary'}`}
                        onClick={() => setFilter(f)}
                        style={{ fontSize: '0.8rem' }}
                      >
                        {f}
                      </button>
                    ))}
                  </div>

                  <div className="mb-3 mt-3">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <label className="form-label fw-bold small text-muted mb-0">Brightness</label>
                      <small className="text-muted fw-bold">{brightness}%</small>
                    </div>
                    <input
                      type="range"
                      className="form-range"
                      min="50"
                      max="150"
                      value={brightness}
                      onChange={(e) => setBrightness(Number(e.target.value))}
                    />
                  </div>
                </div>
              </div>

              {}
              <div className="col-12 col-md-6 d-flex flex-column justify-content-between">
                <div>
                  <div className="mb-3">
                    <label htmlFor="caption" className="form-label fw-bold small text-muted">Caption</label>
                    <textarea
                      id="caption"
                      name="caption"
                      rows={4}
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

                  <div className="mb-3">
                    <label htmlFor="hashtags" className="form-label fw-bold small text-muted">Hashtags (Optional)</label>
                    <input
                      id="hashtags"
                      type="text"
                      className="ig-input form-control"
                      placeholder="e.g. travel, nature, sunset (separate with spaces or commas)"
                      value={hashtagInput}
                      onChange={(e) => setHashtagInput(e.target.value)}
                    />
                    {getTagsList().length > 0 && (
                      <div className="d-flex flex-wrap gap-1.5 mt-2 p-2 rounded-3" style={{ backgroundColor: 'var(--ig-input-bg)', border: '1px solid var(--ig-border)' }}>
                        {getTagsList().map((tag, idx) => (
                          <span key={idx} className="badge bg-primary-subtle text-primary rounded-pill px-2.5 py-1.5 fw-bold text-lowercase" style={{ fontSize: '0.72rem' }}>
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mb-4">
                    <label htmlFor="visibility" className="form-label fw-bold small text-muted">Privacy Settings</label>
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
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  className="w-100 py-2.5 fw-bold"
                  id="create-post-submit"
                  loading={loading}
                >
                  Share Post
                </Button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default CreatePost;
