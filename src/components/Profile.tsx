import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { RootState } from '../store';
import api from '../services/api';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import Button from './Button';

interface UserProfile {
  userId: number;
  username: string;
  fullName: string;
  email: string;
  bio?: string;
  followersCount: number;
  followingCount: number;
}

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

const processProfilePic = (file: File): Promise<Blob> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(img.src);
      const canvas = document.createElement('canvas');
      const dim = 300;
      canvas.width = dim;
      canvas.height = dim;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      const minDim = Math.min(img.width, img.height);
      const sx = (img.width - minDim) / 2;
      const sy = (img.height - minDim) / 2;
      ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, dim, dim);
      canvas.toBlob((blob) => {
        resolve(blob || file);
      }, 'image/jpeg', 0.85);
    };
    img.onerror = () => resolve(file);
  });
};

const Profile: React.FC = () => {
  const navigate = useNavigate();
  const { username } = useParams<{ username: string }>();
  const { user: currentUser } = useSelector((state: RootState) => state.auth);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [posts, setPosts] = useState<PostResponse[]>([]);
  const [isFollowing, setIsFollowing] = useState<boolean>(false);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [profilePicUrl, setProfilePicUrl] = useState<string>('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [selectedPost, setSelectedPost] = useState<PostResponse | null>(null);
  const [commentInput, setCommentInput] = useState<string>('');
  const [postComments, setPostComments] = useState<any[]>([]);
  const [modalMediaIndex, setModalMediaIndex] = useState<number>(0);

  const [isSelectMode, setIsSelectMode] = useState<boolean>(false);
  const [selectedPostIds, setSelectedPostIds] = useState<Set<number>>(new Set());
  const [postToDelete, setPostToDelete] = useState<number | null>(null);
  const [showDeleteSelectedConfirm, setShowDeleteSelectedConfirm] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<'posts' | 'saved'>('posts');
  const [savedPosts, setSavedPosts] = useState<PostResponse[]>([]);

  const [modalType, setModalType] = useState<'followers' | 'following' | null>(null);
  const [modalUsers, setModalUsers] = useState<any[]>([]);
  const [modalUsersLoading, setModalUsersLoading] = useState<boolean>(false);
  const [currentUserFollowing, setCurrentUserFollowing] = useState<Set<number>>(new Set());

  const targetUsername = username || currentUser?.username;

  const fetchSavedPosts = async () => {
    if (!currentUser) return;
    try {
      const savedRes = await api.get('/posts/saved');
      setSavedPosts(savedRes.data);
    } catch (err) {
      setSavedPosts([]);
    }
  };

  const fetchProfileAndPosts = async () => {
    if (!targetUsername) return;
    try {
      
      const res = await api.get(`/users/${targetUsername}`);
      const profileData: UserProfile = res.data;
      setProfile(profileData);
      setProfilePicUrl(`http://localhost:9003/api/auth/profile-picture/${profileData.userId}?t=${Date.now()}`);

      try {
        const postsRes = await api.get(`/users/${profileData.userId}`);
        setPosts(postsRes.data);
      } catch (err) {
        setPosts([]);
      }

      if (currentUser) {
        if (profileData.userId === currentUser.userId) {
          fetchSavedPosts();
        } else {
          setSavedPosts([]);
        }

        if (profileData.userId !== currentUser.userId) {
          const followRes = await api.get('/follows/check', {
            params: {
              followerId: currentUser.userId,
              followingId: profileData.userId,
            },
          });
          setIsFollowing(followRes.data.following);
        }
        try {
          const followingRes = await api.get(`/follows/following/${currentUser.userId}`);
          setCurrentUserFollowing(new Set(followingRes.data));
        } catch (err) {
          console.error('Error fetching following list', err);
        }
      }
    } catch (err) {
      console.error('Error fetching profile', err);
    }
  };

  useEffect(() => {
    setActiveTab('posts');
    fetchProfileAndPosts();
  }, [targetUsername, currentUser]);

  const fetchFollowerCountOnly = async () => {
    if (!profile) return;
    try {
      const res = await api.get(`/users/${profile.username}`);
      setProfile((prev) => prev ? {
        ...prev,
        followersCount: res.data.followersCount,
        followingCount: res.data.followingCount
      } : null);
    } catch (err) {
      
    }
  };

  useEffect(() => {
    if (!profile?.username) return;
    const interval = setInterval(() => {
      fetchFollowerCountOnly();
    }, 8000);
    return () => clearInterval(interval);
  }, [profile?.username]);

  const handleFollowToggle = async () => {
    if (!currentUser || !profile) return;
    try {
      const payload = {
        followerId: currentUser.userId,
        followingId: profile.userId,
      };

      if (isFollowing) {
        await api.delete('/follows', { data: payload });
        setIsFollowing(false);
        setProfile((prev) => prev ? { ...prev, followersCount: Math.max(0, prev.followersCount - 1) } : null);
      } else {
        await api.post('/follows', payload);
        setIsFollowing(true);
        setProfile((prev) => prev ? { ...prev, followersCount: prev.followersCount + 1 } : null);
      }
    } catch (err) {
      console.error('Follow toggle failed', err);
    }
  };

  const handleOpenFollowsModal = async (type: 'followers' | 'following') => {
    if (!profile) return;
    setModalType(type);
    setModalUsersLoading(true);
    setModalUsers([]);
    try {
      const endpoint = type === 'followers' ? `/follows/followers/${profile.userId}` : `/follows/following/${profile.userId}`;
      const res = await api.get(endpoint);
      const userIds: number[] = res.data;

      const resolvedUsers = await Promise.all(
        userIds.map(async (id) => {
          try {
            const userRes = await api.get(`/users/userId/${id}`);
            return userRes.data;
          } catch (e) {
            return { userId: id, username: `user_${id}`, fullName: `User ${id}` };
          }
        })
      );
      setModalUsers(resolvedUsers);
    } catch (err) {
      console.error(`Failed to fetch ${type}`, err);
    } finally {
      setModalUsersLoading(false);
    }
  };

  const handleModalFollowToggle = async (targetUser: any) => {
    if (!currentUser) return;
    const isCurrentlyFollowing = currentUserFollowing.has(targetUser.userId);
    const payload = {
      followerId: currentUser.userId,
      followingId: targetUser.userId,
    };
    try {
      if (isCurrentlyFollowing) {
        await api.delete('/follows', { data: payload });
        setCurrentUserFollowing((prev) => {
          const next = new Set(prev);
          next.delete(targetUser.userId);
          return next;
        });
      } else {
        await api.post('/follows', payload);
        setCurrentUserFollowing((prev) => {
          const next = new Set(prev);
          next.add(targetUser.userId);
          return next;
        });
      }
      fetchProfileAndPosts();
    } catch (err) {
      console.error('Failed to toggle follow in modal', err);
    }
  };

  const handleProfilePictureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0] && profile) {
      const file = e.target.files[0];
      try {
        setUploadError(null);
        const processedBlob = await processProfilePic(file);
        const processedFile = new File([processedBlob], 'profile.jpg', { type: 'image/jpeg' });

        const formData = new FormData();
        formData.append('file', processedFile);

        await api.post('/auth/profile-picture', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        setProfilePicUrl(`http://localhost:9003/api/auth/profile-picture/${profile.userId}?t=${Date.now()}`);
      } catch (err: any) {
        setUploadError(err.response?.data?.errMessage || err.response?.data?.message || 'Upload failed');
      }
    }
  };

  const editFormik = useFormik({
    initialValues: {
      fullName: profile?.fullName || '',
      email: profile?.email || '',
      bio: profile?.bio || '',
    },
    enableReinitialize: true,
    validationSchema: Yup.object({
      fullName: Yup.string()
        .matches(/^[A-Z][a-z]*(?: [A-Z][a-z]*)*$/, 'Each word must start with a capital letter and contain only letters')
        .required('Full Name is required'),
      email: Yup.string().email('Invalid email address').required('Email is required'),
      bio: Yup.string().max(150, 'Max 150 characters'),
    }),
    onSubmit: async (values) => {
      try {
        await api.put('/users/profile', values);
        setIsEditing(false);
        fetchProfileAndPosts();
      } catch (err: any) {
        alert(err.response?.data?.errMessage || err.response?.data?.message || 'Update profile failed');
      }
    },
  });

  const handleOpenPostDetails = async (post: PostResponse) => {
    setSelectedPost(post);
    setPostComments([]);
    setCommentInput('');
    setModalMediaIndex(0);
    try {
      
      if (currentUser && post.author.userId !== currentUser.userId) {
        await api.post(`/users/${post.postId}/viewpost`);
      }

      const commentsRes = await api.get(`/posts/${post.postId}/comment`);
      setPostComments(commentsRes.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleLikeToggle = async (post: PostResponse) => {
    if (!currentUser) return;
    const isLiked = !!post.likedByUser;

    const updatedPost = {
      ...post,
      likedByUser: !isLiked,
      totalLikes: post.totalLikes + (isLiked ? -1 : 1),
    };

    if (selectedPost && selectedPost.postId === post.postId) {
      setSelectedPost(updatedPost);
    }
    setPosts((prev) => prev.map((p) => p.postId === post.postId ? updatedPost : p));

    try {
      if (isLiked) {
        await api.delete(`/users/${post.postId}/likes`);
      } else {
        await api.post(`/users/${post.postId}/likes`);
      }
    } catch (err) {
      console.error(err);
      
      if (selectedPost && selectedPost.postId === post.postId) {
        setSelectedPost(post);
      }
      setPosts((prev) => prev.map((p) => p.postId === post.postId ? post : p));
    }
  };

  const handleSaveToggle = async (post: PostResponse) => {
    if (!currentUser) return;
    const isSaved = !!post.savedByUser;

    const updatedPost = {
      ...post,
      savedByUser: !isSaved,
      totalSaves: post.totalSaves + (isSaved ? -1 : 1),
    };

    if (selectedPost && selectedPost.postId === post.postId) {
      setSelectedPost(updatedPost);
    }
    setPosts((prev) => prev.map((p) => p.postId === post.postId ? updatedPost : p));
    setSavedPosts((prev) => {
      if (isSaved) {
        return prev.filter((p) => p.postId !== post.postId);
      } else {
        return [...prev, updatedPost];
      }
    });

    try {
      if (isSaved) {
        await api.delete(`/users/${post.postId}/savepost`);
      } else {
        await api.post(`/users/${post.postId}/savepost`);
      }
    } catch (err) {
      console.error(err);
      
      if (selectedPost && selectedPost.postId === post.postId) {
        setSelectedPost(post);
      }
      setPosts((prev) => prev.map((p) => p.postId === post.postId ? post : p));
      if (isSaved) {
        setSavedPosts((prev) => [...prev, post]);
      } else {
        setSavedPosts((prev) => prev.filter((p) => p.postId !== post.postId));
      }
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentInput.trim() || !selectedPost) return;
    try {
      await api.post(`/users/${selectedPost.postId}/comment`, commentInput, {
        headers: { 'Content-Type': 'text/plain' },
      });
      setCommentInput('');
      const commentsRes = await api.get(`/posts/${selectedPost.postId}/comment`);
      setPostComments(commentsRes.data);

      const detailsRes = await api.get(`/posts/${selectedPost.postId}`);
      setSelectedPost(detailsRes.data);
      setPosts((prev) => prev.map((p) => p.postId === selectedPost.postId ? detailsRes.data : p));
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeletePost = async (postId: number) => {
    try {
      await api.delete(`/users/posts/${postId}`);
      setSelectedPost(null);
      fetchProfileAndPosts();
    } catch (err) {
      console.error(err);
      alert('Failed to delete post');
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedPostIds.size === 0) return;
    try {
      await Promise.all(
        Array.from(selectedPostIds).map((id) => api.delete(`/users/posts/${id}`))
      );
      setSelectedPostIds(new Set());
      setIsSelectMode(false);
      fetchProfileAndPosts();
    } catch (err) {
      console.error('Failed to delete posts', err);
      alert('Some posts failed to delete.');
    }
  };

  if (!profile) {
    return (
      <div className="text-center mt-5 py-5">
        <div className="spinner-border text-primary" role="status"></div>
      </div>
    );
  }

  const isCurrentUser = currentUser?.userId === profile.userId;

  return (
    <div className="container mt-4" style={{ maxWidth: '935px' }}>
      {}
      <div className="row pb-4 border-bottom align-items-center justify-content-center" style={{ borderColor: 'var(--ig-border)' }}>
        <div className="col-12 col-md-4 text-center mb-3 mb-md-0 position-relative">
          <div className="d-inline-block rounded-circle p-1" style={{ background: 'var(--ig-gradient)' }}>
            <img
              src={profilePicUrl}
              alt="Profile"
              className="rounded-circle object-fit-cover border border-3"
              style={{ width: '150px', height: '150px', borderColor: 'var(--ig-card-bg) !important' }}
              onError={(e) => {
                e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(profile.fullName)}&background=random&size=150`;
              }}
            />
          </div>
          {isCurrentUser && (
            <div className="mt-2">
              <label htmlFor="profile-pic-upload" className="btn ig-btn-outline btn-sm rounded-pill fw-bold" style={{ fontSize: '0.8rem' }}>
                Change Photo
              </label>
              <input
                id="profile-pic-upload"
                type="file"
                accept="image/*"
                className="d-none"
                onChange={handleProfilePictureUpload}
              />
              {uploadError && <div className="text-danger small mt-1">{uploadError}</div>}
            </div>
          )}
        </div>

        <div className="col-12 col-md-8 text-center text-md-start px-md-4">
          <div className="d-flex align-items-center mb-3 justify-content-center justify-content-md-start flex-wrap gap-3">
            <h2 className="fw-normal mb-0 fs-3" id="profile-username">{profile.username}</h2>
            {isCurrentUser ? (
              <div className="d-flex gap-2">
                <Button variant="outline" size="sm" className="rounded-3 fw-bold px-3" onClick={() => setIsEditing(true)}>
                  Edit Profile
                </Button>
                {posts.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    className={`rounded-3 fw-bold px-3 ${isSelectMode ? 'btn-danger text-white' : 'btn-outline-secondary'}`}
                    onClick={() => {
                      setIsSelectMode(!isSelectMode);
                      setSelectedPostIds(new Set());
                    }}
                  >
                    {isSelectMode ? 'Cancel Selection' : 'Manage Posts'}
                  </Button>
                )}
              </div>
            ) : (
              <Button
                variant={isFollowing ? 'outline' : 'primary'}
                size="sm"
                className="px-4 fw-bold rounded-3"
                onClick={handleFollowToggle}
              >
                {isFollowing ? 'Following' : 'Follow'}
              </Button>
            )}
          </div>

          <div className="d-flex justify-content-center justify-content-md-start mb-3 gap-4" style={{ fontSize: '0.95rem' }}>
            <div><span className="fw-bold">{posts.length}</span> posts</div>
            <div onClick={() => handleOpenFollowsModal('followers')} style={{ cursor: 'pointer' }}>
              <span className="fw-bold">{profile.followersCount}</span> followers
            </div>
            <div onClick={() => handleOpenFollowsModal('following')} style={{ cursor: 'pointer' }}>
              <span className="fw-bold">{profile.followingCount}</span> following
            </div>
          </div>

          <div style={{ fontSize: '0.92rem' }}>
            <div className="fw-bold">{profile.fullName}</div>
            <div className="text-muted small mb-1">{profile.email}</div>
            <p className="mb-0 mt-2 text-wrap" style={{ whiteSpace: 'pre-wrap', color: 'var(--ig-text)', maxWidth: '450px', margin: '0 auto' }}>{profile.bio || 'No bio yet.'}</p>
          </div>
        </div>
      </div>

      {/* Sticky Selection Bar if isSelectMode is active */}
      {isSelectMode && (
        <div className="d-flex justify-content-between align-items-center mt-3 mb-0 rounded-3 p-3 border-0" style={{ backgroundColor: 'rgba(237,73,86,0.1)', color: 'var(--ig-red)' }}>
          <div className="fw-bold">
            <i className="bi bi-check2-square me-2" />
            Selected {selectedPostIds.size} posts
          </div>
          <button
            className="btn btn-danger btn-sm rounded-pill px-4 fw-bold"
            disabled={selectedPostIds.size === 0}
            onClick={() => setShowDeleteSelectedConfirm(true)}
          >
            Delete Selected
          </button>
        </div>
      )}

      {/* Tabs */}
      {currentUser && profile && profile.userId === currentUser.userId && (
        <div className="d-flex justify-content-center mt-4" style={{ borderTop: '1px solid var(--ig-border)' }}>
          <button
            className={`btn btn-link text-decoration-none px-4 py-3 d-flex align-items-center gap-2 border-top border-2 rounded-0 ${activeTab === 'posts' ? 'fw-bold' : 'border-transparent'}`}
            onClick={() => setActiveTab('posts')}
            style={{
              fontSize: '12px', textTransform: 'uppercase', letterSpacing: '1px', marginTop: '-1.5px',
              color: activeTab === 'posts' ? 'var(--ig-text)' : 'var(--ig-text-secondary)',
              borderColor: activeTab === 'posts' ? 'var(--ig-text)' : 'transparent',
            }}
          >
            <i className="bi bi-grid-3x3" /> Posts
          </button>
          <button
            className={`btn btn-link text-decoration-none px-4 py-3 d-flex align-items-center gap-2 border-top border-2 rounded-0 ${activeTab === 'saved' ? 'fw-bold' : 'border-transparent'}`}
            onClick={() => {
              setActiveTab('saved');
              fetchSavedPosts();
            }}
            style={{
              fontSize: '12px', textTransform: 'uppercase', letterSpacing: '1px', marginTop: '-1.5px',
              color: activeTab === 'saved' ? 'var(--ig-text)' : 'var(--ig-text-secondary)',
              borderColor: activeTab === 'saved' ? 'var(--ig-text)' : 'transparent',
            }}
          >
            <i className="bi bi-bookmark" /> Saved
          </button>
        </div>
      )}

      {/* Grid of posts */}
      <div className="row mt-4 g-1 g-md-3">
        {((activeTab === 'posts' ? posts : savedPosts)).length === 0 ? (
          <div className="col-12 text-center py-5" style={{ color: 'var(--ig-text-secondary)' }}>
            <i className={activeTab === 'posts' ? "bi bi-camera fs-1 mb-2 text-gradient" : "bi bi-bookmark fs-1 mb-2 text-gradient"} />
            <h4 className="fw-bold">{activeTab === 'posts' ? "No Posts Yet" : "No Saved Posts Yet"}</h4>
          </div>
        ) : (
          (activeTab === 'posts' ? posts : savedPosts).map((post) => {
            const hasMedia = post.mediaList && post.mediaList.length > 0;
            const mainMedia = hasMedia ? post.mediaList[0] : null;
            const isSelected = selectedPostIds.has(post.postId);
            return (
              <div key={post.postId} className="col-4">
                <div
                  className={`ig-grid-item border-3 ${isSelectMode && isSelected ? 'border border-danger' : ''}`}
                  onClick={() => {
                    if (isSelectMode) {
                      const next = new Set(selectedPostIds);
                      if (next.has(post.postId)) {
                        next.delete(post.postId);
                      } else {
                        next.add(post.postId);
                      }
                      setSelectedPostIds(next);
                    } else {
                      handleOpenPostDetails(post);
                    }
                  }}
                >
                  {mainMedia?.mediaType === 'VIDEO' ? (
                    <video
                      src={`${api.defaults.baseURL}/posts/media/${mainMedia.mediaId}`}
                      className="w-100 h-100 object-fit-cover"
                    />
                  ) : mainMedia ? (
                    <img
                      src={`${api.defaults.baseURL}/posts/media/${mainMedia.mediaId}`}
                      alt="Post"
                      className="w-100 h-100 object-fit-cover"
                    />
                  ) : null}

                  {/* Checkbox indicator in select mode */}
                  {isSelectMode && (
                    <div className="position-absolute top-0 end-0 m-2" style={{ zIndex: 12 }}>
                      <div className="rounded-circle d-flex align-items-center justify-content-center border border-white" style={{ width: '24px', height: '24px', backgroundColor: isSelected ? '#dc3545' : 'rgba(0,0,0,0.5)' }}>
                        {isSelected && <i className="bi bi-check text-white fs-5" />}
                      </div>
                    </div>
                  )}

                  {/* Overlay on hover */}
                  {!isSelectMode && (
                    <div className="ig-grid-overlay">
                      <span className="text-white me-3 fw-bold">
                        <i className="bi bi-heart-fill me-1" /> {post.totalLikes}
                      </span>
                      <span className="text-white fw-bold">
                        <i className="bi bi-chat-fill me-1" /> {post.totalComments}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Edit Profile Modal */}
      {isEditing && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.6)', zIndex: 1050 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content rounded-4 border-0 p-3 shadow-lg" style={{ backgroundColor: 'var(--ig-card-bg)', color: 'var(--ig-text)' }}>
              <div className="modal-header border-0">
                <h5 className="modal-title fw-bold">Edit Profile</h5>
                <button type="button" className="btn-close" onClick={() => setIsEditing(false)}></button>
              </div>
              <form onSubmit={editFormik.handleSubmit}>
                <div className="modal-body">
                  <div className="mb-3">
                    <label htmlFor="fullName" className="form-label fw-semibold">Full Name</label>
                    <input
                      id="fullName"
                      name="fullName"
                      type="text"
                      className={`ig-input form-control ${editFormik.touched.fullName && editFormik.errors.fullName ? 'is-invalid' : ''}`}
                      onChange={editFormik.handleChange}
                      value={editFormik.values.fullName}
                    />
                    {editFormik.touched.fullName && editFormik.errors.fullName ? (
                      <div className="invalid-feedback">{editFormik.errors.fullName}</div>
                    ) : null}
                  </div>

                  <div className="mb-3">
                    <label htmlFor="email" className="form-label fw-semibold">Email Address</label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      className={`ig-input form-control ${editFormik.touched.email && editFormik.errors.email ? 'is-invalid' : ''}`}
                      onChange={editFormik.handleChange}
                      value={editFormik.values.email}
                    />
                    {editFormik.touched.email && editFormik.errors.email ? (
                      <div className="invalid-feedback">{editFormik.errors.email}</div>
                    ) : null}
                  </div>

                  <div className="mb-3">
                    <label htmlFor="bio" className="form-label fw-semibold">Bio</label>
                    <textarea
                      id="bio"
                      name="bio"
                      rows={3}
                      className="ig-input form-control"
                      onChange={editFormik.handleChange}
                      value={editFormik.values.bio}
                    />
                  </div>
                </div>
                <div className="modal-footer border-0">
                  <Button type="button" variant="outline" className="rounded-pill px-4" onClick={() => setIsEditing(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" className="rounded-pill px-4">
                    Save Changes
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Premium Post Details Modal (Split screen) */}
      {selectedPost && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.85)', zIndex: 1050 }}>
          <div className="modal-dialog modal-xl modal-dialog-centered">
            <div className="modal-content rounded-4 overflow-hidden border-0 shadow-lg" style={{ backgroundColor: 'var(--ig-card-bg)', color: 'var(--ig-text)' }}>
              <div className="row g-0">
                {/* Media Column (Left) */}
                <div className="col-12 col-md-7 bg-black position-relative d-flex align-items-center justify-content-center" style={{ minHeight: '350px', maxHeight: '680px' }}>
                  {selectedPost.mediaList && selectedPost.mediaList.length > 0 ? (
                    <>
                      {selectedPost.mediaList[modalMediaIndex].mediaType === 'VIDEO' ? (
                        <video
                          key={selectedPost.mediaList[modalMediaIndex].mediaId}
                          src={`${api.defaults.baseURL}/posts/media/${selectedPost.mediaList[modalMediaIndex].mediaId}`}
                          controls
                          className="w-100 h-auto"
                          style={{ maxHeight: '680px' }}
                        />
                      ) : (
                        <img
                          src={`${api.defaults.baseURL}/posts/media/${selectedPost.mediaList[modalMediaIndex].mediaId}`}
                          alt="Post Media"
                          className="w-100 h-auto object-fit-contain"
                          style={{ maxHeight: '680px' }}
                        />
                      )}
                      {selectedPost.mediaList.length > 1 && (
                        <>
                          <button
                            className="btn btn-dark btn-sm rounded-circle position-absolute start-0 ms-3"
                            style={{ opacity: 0.75, top: '50%', transform: 'translateY(-50%)', zIndex: 10 }}
                            onClick={() => setModalMediaIndex((prev) => (prev - 1 + selectedPost.mediaList.length) % selectedPost.mediaList.length)}
                          >
                            <i className="bi bi-chevron-left" />
                          </button>
                          <button
                            className="btn btn-dark btn-sm rounded-circle position-absolute end-0 me-3"
                            style={{ opacity: 0.75, top: '50%', transform: 'translateY(-50%)', zIndex: 10 }}
                            onClick={() => setModalMediaIndex((prev) => (prev + 1) % selectedPost.mediaList.length)}
                          >
                            <i className="bi bi-chevron-right" />
                          </button>
                          <div className="position-absolute bottom-0 start-50 translate-middle-x mb-3 d-flex gap-1.5" style={{ zIndex: 10 }}>
                            {selectedPost.mediaList.map((_, i) => (
                              <span
                                key={i}
                                className="rounded-circle"
                                style={{ width: '6px', height: '6px', backgroundColor: i === modalMediaIndex ? '#fff' : 'rgba(255,255,255,0.45)', transition: 'background-color 0.2s' }}
                              />
                            ))}
                          </div>
                        </>
                      )}
                    </>
                  ) : null}
                </div>

                {/* Details Column (Right) */}
                <div className="col-12 col-md-5 d-flex flex-column" style={{ height: '680px', backgroundColor: 'var(--ig-card-bg)' }}>
                  {/* Header */}
                  <div className="p-3 d-flex align-items-center justify-content-between" style={{ borderBottom: '1px solid var(--ig-border)' }}>
                    <div className="d-flex align-items-center">
                      <div className="rounded-circle p-0.5 me-2 flex-shrink-0" style={{ background: 'var(--ig-gradient)', width: '36px', height: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <img
                          src={`http://localhost:9003/api/auth/profile-picture/${selectedPost.author.userId}`}
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = 'none';
                            const fallback = (e.target as HTMLImageElement).nextElementSibling;
                            if (fallback) fallback.classList.remove('d-none');
                          }}
                          className="rounded-circle object-fit-cover border border-2 border-white"
                          style={{ width: '32px', height: '32px' }}
                          alt=""
                        />
                        <div className="ig-avatar d-none" style={{ width: '32px', height: '32px', fontSize: '0.7rem' }}>
                          {selectedPost.author.username.substring(0, 2).toUpperCase()}
                        </div>
                      </div>
                      <span className="fw-bold" style={{ fontSize: '0.88rem' }}>{selectedPost.author.username}</span>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      {currentUser && selectedPost.author.userId === currentUser.userId && (
                        <button className="btn btn-sm btn-outline-danger border-0 p-1" onClick={() => setPostToDelete(selectedPost.postId)}>
                          <i className="bi bi-trash fs-5" />
                        </button>
                      )}
                      <button type="button" className="btn-close" onClick={() => setSelectedPost(null)} />
                    </div>
                  </div>

                  {/* Content & Comments list */}
                  <div className="p-3 flex-grow-1 overflow-auto" style={{ scrollbarWidth: 'thin' }}>
                    {/* Caption description */}
                    <div className="d-flex gap-2.5 mb-4 align-items-start">
                      <img
                        src={`http://localhost:9003/api/auth/profile-picture/${selectedPost.author.userId}`}
                        className="rounded-circle object-fit-cover flex-shrink-0"
                        style={{ width: '30px', height: '30px' }}
                        onError={(e) => { e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedPost.author.username)}&background=random&size=80`; }}
                        alt=""
                      />
                      <div className="small">
                        <span className="fw-bold me-2">{selectedPost.author.username}</span>
                        <span style={{ color: 'var(--ig-text)' }}>{selectedPost.caption}</span>
                        {selectedPost.hashtags && selectedPost.hashtags.length > 0 && (
                          <div className="mt-1.5">
                            {selectedPost.hashtags.map((tag) => (
                              <span key={tag} className="me-2 fw-semibold text-gradient cursor-pointer text-lowercase" onClick={() => { setSelectedPost(null); navigate(`/trending?tag=${encodeURIComponent(tag)}`); }}>
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="text-muted" style={{ fontSize: '10px', marginTop: '6px' }}>
                          {new Date(selectedPost.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </div>
                      </div>
                    </div>

                    <hr style={{ borderColor: 'var(--ig-border)' }} />

                    {/* Dynamic User Comments list */}
                    {postComments.length === 0 ? (
                      <div className="text-center py-5 text-muted small">No comments yet.</div>
                    ) : (
                      <div className="d-flex flex-column gap-3.5">
                        {postComments.map((c, idx) => (
                          <div key={idx} className="d-flex gap-2.5 align-items-start">
                            <img
                              src={`http://localhost:9003/api/auth/profile-picture/${c.userId}`}
                              className="rounded-circle object-fit-cover flex-shrink-0"
                              style={{ width: '30px', height: '30px' }}
                              onError={(e) => { e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(c.username || 'User')}&background=random&size=80`; }}
                              alt=""
                            />
                            <div className="small w-100">
                              <div>
                                <span className="fw-bold me-2 cursor-pointer" onClick={() => { setSelectedPost(null); navigate(`/profile/${c.username}`); }}>
                                  {c.username || `User ${c.userId}`}
                                </span>
                                <span>{c.comment}</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Actions & Comment Input Form */}
                  <div className="p-3 mt-auto" style={{ borderTop: '1px solid var(--ig-border)' }}>
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <div className="d-flex gap-3">
                        <button className="bg-transparent border-0 p-0 text-decoration-none" onClick={() => handleLikeToggle(selectedPost)}>
                          <i className={`bi fs-4 ${selectedPost.likedByUser ? 'bi-heart-fill text-danger' : 'bi-heart'}`} />
                        </button>
                        <i className="bi bi-chat fs-4" />
                      </div>
                      <button className="bg-transparent border-0 p-0 text-decoration-none" onClick={() => handleSaveToggle(selectedPost)}>
                        <i className={`bi fs-4 ${selectedPost.savedByUser ? 'bi-bookmark-fill text-primary' : 'bi-bookmark'}`} />
                      </button>
                    </div>
                    <div className="mb-3 small fw-bold" style={{ fontSize: '0.84rem' }}>
                      {selectedPost.totalLikes.toLocaleString()} likes &bull; {selectedPost.totalViews} views &bull; {selectedPost.totalSaves} saves
                    </div>

                    <form onSubmit={handleAddComment} className="ig-comment-input">
                      <input
                        type="text"
                        placeholder="Add a comment..."
                        value={commentInput}
                        onChange={(e) => setCommentInput(e.target.value)}
                      />
                      <Button type="submit" variant="text" disabled={!commentInput.trim()}>Post</Button>
                    </form>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Followers & Following Modal */}
      {modalType && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.6)', zIndex: 1050 }}>
          <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable" style={{ maxWidth: '400px' }}>
            <div className="modal-content rounded-4 border-0 p-3 shadow-lg" style={{ minHeight: '300px', backgroundColor: 'var(--ig-card-bg)', color: 'var(--ig-text)' }}>
              <div className="modal-header border-0 pb-1 align-items-center">
                <h5 className="modal-title fw-bold mx-auto text-capitalize" style={{ fontSize: '16px' }}>
                  {modalType}
                </h5>
                <button type="button" className="btn-close ms-0 position-absolute end-0 me-3" onClick={() => setModalType(null)}></button>
              </div>
              <hr className="my-2" style={{ borderColor: 'var(--ig-border)' }} />
              <div className="modal-body overflow-auto px-1 py-2" style={{ maxHeight: '350px' }}>
                {modalUsersLoading ? (
                  <div className="text-center py-4">
                    <div className="spinner-border spinner-border-sm" style={{ color: 'var(--ig-blue)' }} role="status"></div>
                  </div>
                ) : modalUsers.length === 0 ? (
                  <div className="text-center py-4 small fw-semibold" style={{ color: 'var(--ig-text-secondary)' }}>
                    No {modalType} found.
                  </div>
                ) : (
                  <div className="d-flex flex-column gap-3.5">
                    {modalUsers.map((mUser) => {
                      const isF = currentUserFollowing.has(mUser.userId);
                      const isSelf = currentUser?.userId === mUser.userId;
                      return (
                        <div key={mUser.userId} className="d-flex align-items-center justify-content-between px-2">
                          <div className="d-flex align-items-center gap-2.5">
                            <img
                              src={`http://localhost:9003/api/auth/profile-picture/${mUser.userId}`}
                              className="rounded-circle object-fit-cover"
                              style={{ width: '36px', height: '36px' }}
                              onError={(e) => { e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(mUser.username)}&background=random&size=100`; }}
                              alt=""
                            />
                            <div>
                              <div className="fw-bold small" style={{ fontSize: '0.84rem' }}>
                                <Link
                                  to={`/profile/${mUser.username}`}
                                  className="text-decoration-none"
                                  style={{ color: 'var(--ig-text)' }}
                                  onClick={() => setModalType(null)}
                                >
                                  {mUser.username}
                                </Link>
                              </div>
                              <div style={{ fontSize: '11px', color: 'var(--ig-text-secondary)' }}>{mUser.fullName}</div>
                            </div>
                          </div>
                          {currentUser && !isSelf && (
                            <button
                              className={`btn btn-sm py-1 px-3 fw-bold rounded-3 ${isF ? 'ig-btn-outline' : 'ig-btn-primary'}`}
                              onClick={() => handleModalFollowToggle(mUser)}
                              style={{ fontSize: '12px' }}
                            >
                              {isF ? 'Following' : 'Follow'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Custom Instagram-Style Delete Post Confirmation Modal */}
      {postToDelete && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.7)', zIndex: 1200 }} onClick={() => setPostToDelete(null)}>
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

      {/* Custom Instagram-Style Delete Multiple Posts Confirmation Modal */}
      {showDeleteSelectedConfirm && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.7)', zIndex: 1200 }} onClick={() => setShowDeleteSelectedConfirm(false)}>
          <div className="modal-dialog modal-dialog-centered modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content border-0 rounded-4 overflow-hidden" style={{ backgroundColor: 'var(--ig-card-bg)', color: 'var(--ig-text)' }}>
              <div className="p-4 text-center">
                <h5 className="fw-bold mb-2" style={{ fontSize: '1.1rem' }}>Delete {selectedPostIds.size} posts?</h5>
                <p className="text-muted small mb-0">Are you sure you want to delete all selected posts? This action is irreversible.</p>
              </div>
              <div className="d-flex flex-column border-top border-secondary-subtle">
                <button
                  type="button"
                  className="btn btn-link text-danger fw-bold text-decoration-none py-3 border-bottom border-secondary-subtle rounded-0"
                  onClick={() => {
                    handleDeleteSelected();
                    setShowDeleteSelectedConfirm(false);
                  }}
                  style={{ fontSize: '0.9rem' }}
                >
                  Delete
                </button>
                <button
                  type="button"
                  className="btn btn-link text-muted text-decoration-none py-3 rounded-0"
                  onClick={() => setShowDeleteSelectedConfirm(false)}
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

export default Profile;
