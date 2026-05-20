import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '../store';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import Button from './Button';

interface PostResponse {
  postId: number;
  caption: string;
  mediaList: Array<{
    mediaId: number;
    mediaType: 'IMAGE' | 'VIDEO';
    media?: string; 
    mediaOrder: number;
  }>;
  author: {
    userId: number;
    username: string;
    fullName: string;
  };
  hashtags: string[];
  totalLikes: number;
  totalComments: number;
  totalViews: number;
  totalSaves: number;
  likedByUser?: boolean;
  savedByUser?: boolean;
  createdAt: string;
}
const Home: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useSelector((state: RootState) => state.auth);

  const [posts, setPosts] = useState<PostResponse[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [showWelcomeMsg, setShowWelcomeMsg] = useState<boolean>(false);
  const [postSuccessMsg, setPostSuccessMsg] = useState<boolean>(false);
  const [postDeletedMsg, setPostDeletedMsg] = useState<boolean>(false);
  const [postToDelete, setPostToDelete] = useState<number | null>(null);

  const [activePostComments, setActivePostComments] = useState<{ [postId: number]: any[] }>({});
  const [commentInputs, setCommentInputs] = useState<{ [postId: number]: string }>({});
  const [activeMediaIndices, setActiveMediaIndices] = useState<{ [postId: number]: number }>({});
  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [editCommentText, setEditCommentText] = useState<string>('');
  const [animatingHearts, setAnimatingHearts] = useState<{ [postId: number]: boolean }>({});

  const fetchFeed = async () => {
    try {
      const response = await api.get('/posts/feed');
      setPosts(response.data);
    } catch (err: any) {
      setError(err.response?.data?.errMessage || err.response?.data?.message || 'Failed to load posts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (sessionStorage.getItem('justRegistered') === 'true') {
      setShowWelcomeMsg(true);
      sessionStorage.removeItem('justRegistered');
    }
    if (sessionStorage.getItem('postCreatedSuccess') === 'true') {
      setPostSuccessMsg(true);
      sessionStorage.removeItem('postCreatedSuccess');
    }
  }, []);

  useEffect(() => {
    if (user) {
      fetchFeed();
    }
  }, [user]);

  const handleLikeToggle = async (post: PostResponse) => {
    if (!user) return;
    const isLiked = !!post.likedByUser;

    setPosts((prev) =>
      prev.map((p) =>
        p.postId === post.postId
          ? {
              ...p,
              likedByUser: !isLiked,
              totalLikes: p.totalLikes + (isLiked ? -1 : 1),
            }
          : p
      )
    );

    try {
      if (isLiked) {
        await api.delete(`/users/${post.postId}/likes`);
      } else {
        await api.post(`/users/${post.postId}/likes`);
      }
    } catch (err) {
      console.error('Like toggle failed', err);
      
      setPosts((prev) =>
        prev.map((p) =>
          p.postId === post.postId
            ? {
                ...p,
                likedByUser: isLiked,
                totalLikes: p.totalLikes + (isLiked ? 1 : -1),
              }
            : p
        )
      );
    }
  };

  const handleMediaDoubleClick = (post: PostResponse) => {
    if (!user) return;

    setAnimatingHearts(prev => ({ ...prev, [post.postId]: true }));
    setTimeout(() => {
      setAnimatingHearts(prev => ({ ...prev, [post.postId]: false }));
    }, 800);

    if (!post.likedByUser) {
      handleLikeToggle(post);
    }
  };

  const handleSaveToggle = async (post: PostResponse) => {
    if (!user) return;
    const isSaved = !!post.savedByUser;

    setPosts((prev) =>
      prev.map((p) =>
        p.postId === post.postId
          ? {
              ...p,
              savedByUser: !isSaved,
              totalSaves: p.totalSaves + (isSaved ? -1 : 1),
            }
          : p
      )
    );

    try {
      if (isSaved) {
        await api.delete(`/users/${post.postId}/savepost`);
      } else {
        await api.post(`/users/${post.postId}/savepost`);
      }
    } catch (err) {
      console.error('Save post failed', err);
      
      setPosts((prev) =>
        prev.map((p) =>
          p.postId === post.postId
            ? {
                ...p,
                savedByUser: isSaved,
                totalSaves: p.totalSaves + (isSaved ? 1 : -1),
              }
            : p
        )
      );
    }
  };

  const loadComments = async (postId: number) => {
    try {
      const res = await api.get(`/posts/${postId}/comment`);
      setActivePostComments((prev) => ({ ...prev, [postId]: res.data }));
    } catch (err) {
      console.error('Failed to load comments', err);
    }
  };

  const handleAddComment = async (e: React.FormEvent, postId: number) => {
    e.preventDefault();
    const commentText = commentInputs[postId];
    if (!commentText || !commentText.trim()) return;

    try {
      await api.post(`/users/${postId}/comment`, commentText, {
        headers: { 'Content-Type': 'text/plain' },
      });
      
      setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
      
      loadComments(postId);
      
      const detailsRes = await api.get(`/posts/${postId}`);
      setPosts((prev) => prev.map((p) => p.postId === postId ? detailsRes.data : p));
    } catch (err) {
      console.error('Failed to add comment', err);
    }
  };

  const handleCommentInputChange = (postId: number, value: string) => {
    setCommentInputs((prev) => ({ ...prev, [postId]: value }));
  };

  const handleSharePost = async (postId: number) => {
    try {
      await api.post(`/users/${postId}/sharepost`);
      const postLink = `${window.location.origin}/posts/${postId}`;
      
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(postLink);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = postLink;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      
      alert('Post link copied to clipboard!');
    } catch (err: any) {
      console.error('Failed to share post', err);
      alert('Failed to copy post link');
    }
  };

  const handleDeletePost = async (postId: number) => {
    try {
      await api.delete(`/users/posts/${postId}`);
      setPosts((prev) => prev.filter((p) => p.postId !== postId));
      setPostDeletedMsg(true);
      
      setTimeout(() => setPostDeletedMsg(false), 4000);
    } catch (err: any) {
      console.error('Failed to delete post', err);
      alert('Failed to delete post');
    }
  };

  const handleEditComment = async (postId: number, commentId: number) => {
    if (!editCommentText.trim()) return;
    try {
      await api.put(`/users/${postId}/comment/${commentId}`, editCommentText, {
        headers: { 'Content-Type': 'text/plain' }
      });
      loadComments(postId);
      setEditingCommentId(null);
      setEditCommentText('');
    } catch (err: any) {
      console.error('Failed to edit comment', err);
      alert('Failed to edit comment');
    }
  };

  const handleDeleteComment = async (postId: number, commentId: number) => {
    if (!window.confirm('Delete this comment?')) return;
    try {
      await api.delete(`/users/${postId}/comment/${commentId}`);
      loadComments(postId);
    } catch (err: any) {
      console.error('Failed to delete comment', err);
      alert('Failed to delete comment');
    }
  };

  if (!user) {
    return <div className="text-center mt-5">Please log in to see posts.</div>;
  }

  if (loading) {
    return (
      <div className="text-center mt-5 py-5">
        <div className="spinner-border text-primary" role="status"></div>
      </div>
    );
  }

  return (
    <div className="container mt-4" style={{ maxWidth: '630px' }}>
      {showWelcomeMsg && (
        <div className="alert alert-success alert-dismissible fade show text-center rounded-3 fw-semibold shadow-sm mb-4" role="alert">
          Welcome to Instagram! Your account has been created successfully.
          <button type="button" className="btn-close" onClick={() => setShowWelcomeMsg(false)} aria-label="Close"></button>
        </div>
      )}
      {postSuccessMsg && (
        <div className="alert alert-success alert-dismissible fade show text-center rounded-3 fw-semibold shadow-sm mb-4" role="alert">
          Your post has been successfully published!
          <button type="button" className="btn-close" onClick={() => setPostSuccessMsg(false)} aria-label="Close"></button>
        </div>
      )}
      {postDeletedMsg && (
        <div className="alert alert-success alert-dismissible fade show text-center rounded-3 fw-semibold shadow-sm mb-4" role="alert">
          Your post has been successfully deleted!
          <button type="button" className="btn-close" onClick={() => setPostDeletedMsg(false)} aria-label="Close"></button>
        </div>
      )}
      {error && <div className="alert alert-danger">{error}</div>}

          {posts.length === 0 && !error ? (
            <div className="ig-card p-5 text-center">
              <i className="bi bi-people fs-1 mb-3 text-gradient" />
              <h4 className="fw-bold">Welcome to Instagram</h4>
              <p className="small mb-0" style={{ color: 'var(--ig-text-secondary)' }}>Follow other users or search hashtag trends to see posts here!</p>
            </div>
          ) : (
            posts.map((post) => {
              const hasMedia = post.mediaList && post.mediaList.length > 0;
              const activeIdx = activeMediaIndices[post.postId] || 0;
              const currentMedia = hasMedia ? post.mediaList[activeIdx] : null;

              return (
                <div key={post.postId} className="ig-post-card mb-4">
                  {}
                  <div className="ig-post-header">
                    <div className="d-flex align-items-center" style={{ cursor: 'pointer' }} onClick={() => navigate(`/profile/${post.author.username}`)}>
                      <div className="me-2 p-0" style={{ position: 'relative' }}>
                        <div className="rounded-circle p-0.5 flex-shrink-0" style={{ background: 'var(--ig-gradient)', width: '42px', height: '42px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <img
                            src={`http://localhost:9003/api/auth/profile-picture/${post.author.userId}`}
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.display = 'none';
                              const fallback = (e.target as HTMLImageElement).nextElementSibling;
                              if (fallback) fallback.classList.remove('d-none');
                            }}
                            className="rounded-circle object-fit-cover"
                            style={{ width: '34px', height: '34px', border: '2px solid var(--ig-card-bg)' }}
                            alt=""
                          />
                          <div className="ig-avatar d-none" style={{ width: '34px', height: '34px', fontSize: '0.7rem' }}>
                            {post.author.username.substring(0, 2).toUpperCase()}
                          </div>
                        </div>
                      </div>
                      <div>
                        <div className="fw-bold" style={{ fontSize: '0.88rem' }}>{post.author.username}</div>
                      </div>
                    </div>
                    <div className="dropdown">
                      <button className="ig-action-btn" type="button" data-bs-toggle="dropdown">
                        <i className="bi bi-three-dots fs-5" />
                      </button>
                      <ul className="dropdown-menu dropdown-menu-end border-0 shadow rounded-3" style={{ minWidth: '160px', backgroundColor: 'var(--ig-card-bg)', border: '1px solid var(--ig-border)' }}>
                        <li><button className="dropdown-item py-2 px-3 text-start rounded-2" style={{ color: 'var(--ig-text)' }} onClick={() => handleSaveToggle(post)}>{post.savedByUser ? 'Unsave Post' : 'Save Post'}</button></li>
                        <li><button className="dropdown-item py-2 px-3 text-start rounded-2" style={{ color: 'var(--ig-text)' }} onClick={() => handleSharePost(post.postId)}>Share Post</button></li>
                        {Number(user?.userId) === Number(post.author.userId) && (
                          <li><button className="dropdown-item py-2 px-3 text-start rounded-2 text-danger fw-bold" onClick={() => setPostToDelete(post.postId)}>Delete Post</button></li>
                        )}
                      </ul>
                    </div>
                  </div>

                  {}
                  {currentMedia && (
                    <div 
                      className="bg-black position-relative d-flex align-items-center justify-content-center cursor-pointer" 
                      style={{ maxHeight: '600px', minHeight: '300px', overflow: 'hidden' }}
                      onDoubleClick={() => handleMediaDoubleClick(post)}
                    >
                      {}
                      <div className={`double-click-heart ${animatingHearts[post.postId] ? 'animate-heart' : ''}`}>
                        <i className="bi bi-heart-fill" style={{ color: '#ff3040' }} />
                      </div>

                      {currentMedia.mediaType === 'VIDEO' ? (
                        <video
                          key={currentMedia.mediaId}
                          src={`${api.defaults.baseURL}/posts/media/${currentMedia.mediaId}`}
                          controls
                          className="w-100 h-auto"
                        />
                      ) : (
                        <img
                          src={`${api.defaults.baseURL}/posts/media/${currentMedia.mediaId}`}
                          alt="Post content"
                          className="w-100 h-auto"
                        />
                      )}
                      
                      {post.mediaList.length > 1 && (
                        <>
                          <button
                            className="btn btn-dark btn-sm rounded-circle position-absolute start-0 ms-3"
                            style={{ opacity: 0.75, top: '50%', transform: 'translateY(-50%)', zIndex: 10 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveMediaIndices(prev => ({
                                ...prev,
                                [post.postId]: (activeIdx - 1 + post.mediaList.length) % post.mediaList.length
                              }));
                            }}
                          >
                            <i className="bi bi-chevron-left" />
                          </button>
                          <button
                            className="btn btn-dark btn-sm rounded-circle position-absolute end-0 me-3"
                            style={{ opacity: 0.75, top: '50%', transform: 'translateY(-50%)', zIndex: 10 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveMediaIndices(prev => ({
                                ...prev,
                                [post.postId]: (activeIdx + 1) % post.mediaList.length
                              }));
                            }}
                          >
                            <i className="bi bi-chevron-right" />
                          </button>
                          <div className="position-absolute bottom-0 start-50 translate-middle-x mb-3 d-flex gap-1.5" style={{ zIndex: 10 }}>
                            {post.mediaList.map((_, i) => (
                              <span
                                key={i}
                                className="rounded-circle"
                                style={{ width: '6px', height: '6px', backgroundColor: i === activeIdx ? '#fff' : 'rgba(255,255,255,0.45)', transition: 'background-color 0.2s' }}
                              />
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* Action Buttons row */}
                  <div className="ig-post-actions">
                    <div className="d-flex gap-1">
                      <button className="ig-action-btn" onClick={() => handleLikeToggle(post)}>
                        <i className={`bi ${post.likedByUser ? 'bi-heart-fill text-danger' : 'bi-heart'}`} />
                      </button>
                      <button className="ig-action-btn" onClick={() => loadComments(post.postId)}>
                        <i className="bi bi-chat" />
                      </button>
                    </div>
                    <button className="ig-action-btn" onClick={() => handleSaveToggle(post)}>
                      <i className={`bi ${post.savedByUser ? 'bi-bookmark-fill text-primary' : 'bi-bookmark'}`} />
                    </button>
                  </div>

                  {/* Post body: likes, caption, comments */}
                  <div className="ig-post-body">
                    {/* Likes count */}
                    <div className="fw-bold mb-2" style={{ fontSize: '0.85rem' }}>{post.totalLikes.toLocaleString()} likes</div>

                    {/* Caption */}
                    <div className="mb-2" style={{ fontSize: '0.86rem' }}>
                      <span className="fw-bold me-2 cursor-pointer" onClick={() => navigate(`/profile/${post.author.username}`)}>{post.author.username}</span>
                      <span style={{ color: 'var(--ig-text)' }}>{post.caption}</span>
                      {post.hashtags && post.hashtags.length > 0 && (
                        <span className="ms-2">
                          {post.hashtags.map((tag) => (
                            <span
                              key={tag}
                              className="me-2 fw-semibold text-gradient cursor-pointer text-lowercase"
                              onClick={() => navigate(`/trending?tag=${encodeURIComponent(tag)}`)}
                            >
                              {tag}
                            </span>
                          ))}
                        </span>
                      )}
                    </div>

                    {}
                    <div className="small mb-2" style={{ color: 'var(--ig-text-secondary)', fontSize: '0.78rem' }}>
                      {post.totalViews} views &bull; {post.totalSaves} saves
                    </div>

                    {/* View comments link */}
                    {post.totalComments > 0 && !activePostComments[post.postId] && (
                      <button
                        className="btn btn-link btn-sm text-decoration-none p-0 mb-2 fw-semibold"
                        style={{ color: 'var(--ig-text-secondary)', fontSize: '0.82rem' }}
                        onClick={() => loadComments(post.postId)}
                      >
                        View all {post.totalComments} comments
                      </button>
                    )}

                    {}
                    {activePostComments[post.postId] && (
                      <div className="mb-2 d-flex flex-column gap-1.5" style={{ fontSize: '0.82rem' }}>
                        {activePostComments[post.postId].map((comment) => (
                          <div key={comment.commentId} className="d-flex justify-content-between align-items-start py-0.5">
                            {editingCommentId === comment.commentId ? (
                              <div className="w-100 my-1">
                                <input
                                  type="text"
                                  className="ig-input form-control form-control-sm mb-2"
                                  value={editCommentText}
                                  onChange={(e) => setEditCommentText(e.target.value)}
                                />
                                <div className="d-flex gap-1.5">
                                  <button type="button" className="ig-btn-primary btn btn-sm py-1 px-3" style={{ fontSize: '0.75rem' }} onClick={() => handleEditComment(post.postId, comment.commentId)}>Save</button>
                                  <button type="button" className="btn btn-sm btn-outline-secondary py-1 px-3" style={{ fontSize: '0.75rem' }} onClick={() => { setEditingCommentId(null); setEditCommentText(''); }}>Cancel</button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <div>
                                  <span className="fw-bold me-2 cursor-pointer" onClick={() => navigate(`/profile/${comment.username}`)}>{comment.username || `User ${comment.userId}`}</span>
                                  <span>{comment.comment}</span>
                                </div>
                                {Number(user?.userId) === Number(comment.userId) && (
                                  <div className="d-flex gap-2 ms-3 flex-shrink-0 align-items-center">
                                    <button type="button" className="btn btn-link p-0 border-0 text-muted" style={{ fontSize: '0.78rem' }}
                                      onClick={() => { setEditingCommentId(comment.commentId); setEditCommentText(comment.comment); }}>
                                      <i className="bi bi-pencil" />
                                    </button>
                                    <button type="button" className="btn btn-link p-0 border-0 text-danger" style={{ fontSize: '0.78rem' }}
                                      onClick={() => handleDeleteComment(post.postId, comment.commentId)}>
                                      <i className="bi bi-trash" />
                                    </button>
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {}
                    <div style={{ color: 'var(--ig-text-secondary)', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.04em', marginTop: '4px' }}>
                      {new Date(post.createdAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}
                    </div>
                  </div>

                  {}
                  <form onSubmit={(e) => handleAddComment(e, post.postId)} className="ig-comment-row">
                    <input
                      type="text"
                      placeholder="Add a comment..."
                      value={commentInputs[post.postId] || ''}
                      onChange={(e) => handleCommentInputChange(post.postId, e.target.value)}
                    />
                    <Button type="submit" variant="text" disabled={!commentInputs[post.postId]?.trim()}>Post</Button>
                  </form>
                </div>
              );
            })
          )}
      
      {}
      {postToDelete && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.7)', zIndex: 1100 }} onClick={() => setPostToDelete(null)}>
          <div className="modal-dialog modal-dialog-centered modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content border-0 rounded-4 overflow-hidden" style={{ backgroundColor: 'var(--ig-card-bg)', color: 'var(--ig-text)' }}>
              <div className="p-4 text-center">
                <h5 className="fw-bold mb-2" style={{ fontSize: '1.1rem' }}>Delete post?</h5>
                <p className="text-muted small mb-0">Are you sure you want to delete this post? This action is irreversible.</p>
              </div>
              <div className="d-flex flex-column border-top border-secondary-subtle">
                <button
                  type="button"
                  className="btn btn-link text-danger fw-bold text-decoration-none py-3 border-bottom border-secondary-subtle rounded-0"
                  onClick={() => {
                    handleDeletePost(postToDelete);
                    setPostToDelete(null);
                  }}
                  style={{ fontSize: '0.9rem' }}
                >
                  Delete
                </button>
                <button
                  type="button"
                  className="btn btn-link text-muted text-decoration-none py-3 rounded-0"
                  onClick={() => setPostToDelete(null)}
                  style={{ fontSize: '0.9rem' }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Home;
