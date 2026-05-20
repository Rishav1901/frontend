import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { RootState } from '../store';
import api from '../services/api';

interface TrendingPost {
  trendingPostId: number;
  postId: number;
  trendingScore: number;
  totalLikes: number;
  totalComments: number;
  totalViews: number;
  calculatedAt: string;
}

interface TrendingHashtag {
  trendingHashtagId: number;
  hashtagId: number;
  tag?: string;
  trendingScore: number;
  usageCount: number;
  calculatedAt: string;
}

interface PostResponse {
  postId: number;
  caption: string;
  mediaList: Array<{
    mediaId: number;
    mediaType: 'IMAGE' | 'VIDEO';
    media?: string; // base64 string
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

const Trending: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tagParam = searchParams.get('tag');

  const { user } = useSelector((state: RootState) => state.auth);

  const [trendingPosts, setTrendingPosts] = useState<TrendingPost[]>([]);
  const [postsDetails, setPostsDetails] = useState<Record<number, PostResponse>>({});
  const [trendingHashtags, setTrendingHashtags] = useState<TrendingHashtag[]>([]);
  const [hashtagPosts, setHashtagPosts] = useState<PostResponse[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Modal details state
  const [selectedPost, setSelectedPost] = useState<PostResponse | null>(null);
  const [postComments, setPostComments] = useState<any[]>([]);
  const [commentInput, setCommentInput] = useState<string>('');
  const [modalMediaIndex, setModalMediaIndex] = useState<number>(0);

  const [sortBy, setSortBy] = useState<string>('score');
  const [filterBy, setFilterBy] = useState<string>('all');

  const getSortedAndFilteredPosts = () => {
    let list = [...trendingPosts];
    
    // Filter
    if (filterBy === 'images') {
      list = list.filter(tp => postsDetails[tp.postId]?.mediaList?.[0]?.mediaType === 'IMAGE');
    } else if (filterBy === 'videos') {
      list = list.filter(tp => postsDetails[tp.postId]?.mediaList?.[0]?.mediaType === 'VIDEO');
    }

    // Sort
    if (sortBy === 'popularity') {
      return list.sort((a, b) => b.totalLikes + b.totalComments - (a.totalLikes + a.totalComments));
    }
    if (sortBy === 'recency') {
      return list.sort((a, b) => {
        const dateA = postsDetails[a.postId]?.createdAt ? new Date(postsDetails[a.postId].createdAt).getTime() : 0;
        const dateB = postsDetails[b.postId]?.createdAt ? new Date(postsDetails[b.postId].createdAt).getTime() : 0;
        return dateB - dateA;
      });
    }
    return list.sort((a, b) => b.trendingScore - a.trendingScore);
  };

  const fetchTrendingData = async () => {
    setLoading(true);
    setError(null);
    try {
      if (tagParam) {
        // 1. Tag search mode
        const cleanTag = tagParam.startsWith('#') ? tagParam.substring(1) : tagParam;
        
        const tagRes = await api.get('/search/hashtag', { params: { tag: cleanTag } });
        if (tagRes.data && tagRes.data.length > 0) {
          const hashtagId = tagRes.data[0].hashtagId;
          const postsRes = await api.get(`/search/hashtag/${hashtagId}`);
          setHashtagPosts(postsRes.data);
        } else {
          setHashtagPosts([]);
        }
      } else {
        // 2. Overview trending mode
        let posts: TrendingPost[] = [];
        let fetchedPostsSuccessfully = false;

        try {
          const postsRes = await api.get('/trending/posts');
          posts = postsRes.data.data || [];
          setTrendingPosts(posts);
          fetchedPostsSuccessfully = true;
        } catch (postsErr: any) {
          if (postsErr.response?.status !== 404) {
            setError('Failed to fetch popular posts.');
          }
          setTrendingPosts([]);
        }

        try {
          const hashtagsRes = await api.get('/trending/hashtags');
          setTrendingHashtags(hashtagsRes.data.data || []);
        } catch (hashtagsErr: any) {
          if (hashtagsErr.response?.status !== 404 && !fetchedPostsSuccessfully) {
            setError('Failed to fetch trending hashtags.');
          }
          setTrendingHashtags([]);
        }

        if (posts.length > 0) {
          const ids = posts.map((tp: TrendingPost) => tp.postId).join(',');
          try {
            const res = await api.get('/posts/details', { params: { ids } });
            const detailsList = res.data || [];
            const detailsMap: Record<number, PostResponse> = {};
            detailsList.forEach((p: PostResponse) => {
              detailsMap[p.postId] = p;
            });
            setPostsDetails(detailsMap);
          } catch (err) {
            console.error('Failed to fetch details for posts', err);
          }
        }
      }
    } catch (err: any) {
      console.error(err);
      setError('Failed to fetch trending data.');
    } finally {
      setLoading(false);
    }
  };

  const fetchTrendingDataSilent = async () => {
    try {
      if (tagParam) {
        const cleanTag = tagParam.startsWith('#') ? tagParam.substring(1) : tagParam;
        const tagRes = await api.get('/search/hashtag', { params: { tag: cleanTag } });
        if (tagRes.data && tagRes.data.length > 0) {
          const hashtagId = tagRes.data[0].hashtagId;
          const postsRes = await api.get(`/search/hashtag/${hashtagId}`);
          setHashtagPosts(postsRes.data);
        }
      } else {
        const postsRes = await api.get('/trending/posts');
        const posts = postsRes.data.data || [];
        setTrendingPosts(posts);

        const hashtagsRes = await api.get('/trending/hashtags');
        setTrendingHashtags(hashtagsRes.data.data || []);

        if (posts.length > 0) {
          const ids = posts.map((tp: TrendingPost) => tp.postId).join(',');
          try {
            const res = await api.get('/posts/details', { params: { ids } });
            const detailsList = res.data || [];
            const detailsMap: Record<number, PostResponse> = {};
            detailsList.forEach((p: PostResponse) => {
              detailsMap[p.postId] = p;
            });
            setPostsDetails(detailsMap);
          } catch (err) {
            // ignore
          }
        }
      }
    } catch (err) {
      // ignore background errors
    }
  };

  useEffect(() => {
    fetchTrendingData();
    const interval = setInterval(() => {
      fetchTrendingDataSilent();
    }, 10000);
    return () => clearInterval(interval);
  }, [tagParam]);

  const handleOpenPostDetails = async (postId: number) => {
    try {
      const res = await api.get(`/posts/${postId}`);
      const postData = res.data;
      setSelectedPost(postData);
      setPostComments([]);
      setCommentInput('');
      setModalMediaIndex(0);

      // View post API
      if (user && postData.author.userId !== user.userId) {
        await api.post(`/users/${postId}/viewpost`);
      }

      const commentsRes = await api.get(`/posts/${postId}/comment`);
      setPostComments(commentsRes.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleLikeToggle = async (post: PostResponse) => {
    if (!user) return;
    const isLiked = !!post.likedByUser;

    // Optimistic Update
    const updatedPost = {
      ...post,
      likedByUser: !isLiked,
      totalLikes: post.totalLikes + (isLiked ? -1 : 1),
    };

    if (selectedPost && selectedPost.postId === post.postId) {
      setSelectedPost(updatedPost);
    }
    
    // Update trendingPosts list
    setTrendingPosts((prev) =>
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

    // Update postsDetails map
    setPostsDetails((prev) => {
      if (prev[post.postId]) {
        return {
          ...prev,
          [post.postId]: updatedPost,
        };
      }
      return prev;
    });

    // Update hashtagPosts list
    setHashtagPosts((prev) =>
      prev.map((p) => (p.postId === post.postId ? updatedPost : p))
    );

    try {
      if (isLiked) {
        await api.delete(`/users/${post.postId}/likes`);
      } else {
        await api.post(`/users/${post.postId}/likes`);
      }
    } catch (err) {
      console.error(err);
      // Rollback
      if (selectedPost && selectedPost.postId === post.postId) {
        setSelectedPost(post);
      }
      setTrendingPosts((prev) =>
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
      setPostsDetails((prev) => {
        if (prev[post.postId]) {
          return {
            ...prev,
            [post.postId]: post,
          };
        }
        return prev;
      });
      setHashtagPosts((prev) =>
        prev.map((p) => (p.postId === post.postId ? post : p))
      );
    }
  };

  const handleSaveToggle = async (post: PostResponse) => {
    if (!user) return;
    const isSaved = !!post.savedByUser;

    // Optimistic Update
    const updatedPost = {
      ...post,
      savedByUser: !isSaved,
      totalSaves: post.totalSaves + (isSaved ? -1 : 1),
    };

    if (selectedPost && selectedPost.postId === post.postId) {
      setSelectedPost(updatedPost);
    }

    setPostsDetails((prev) => {
      if (prev[post.postId]) {
        return {
          ...prev,
          [post.postId]: updatedPost,
        };
      }
      return prev;
    });

    setHashtagPosts((prev) =>
      prev.map((p) => (p.postId === post.postId ? updatedPost : p))
    );

    try {
      if (isSaved) {
        await api.delete(`/users/${post.postId}/savepost`);
      } else {
        await api.post(`/users/${post.postId}/savepost`);
      }
    } catch (err) {
      console.error(err);
      // Rollback
      if (selectedPost && selectedPost.postId === post.postId) {
        setSelectedPost(post);
      }
      setPostsDetails((prev) => {
        if (prev[post.postId]) {
          return {
            ...prev,
            [post.postId]: post,
          };
        }
        return prev;
      });
      setHashtagPosts((prev) =>
        prev.map((p) => (p.postId === post.postId ? post : p))
      );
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
    } catch (err) {
      console.error(err);
    }
  };

  const triggerRecalculate = async () => {
    setLoading(true);
    try {
      await api.post('/trending/recalculate');
      await fetchTrendingData();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center mt-5">
        <div className="spinner-border text-primary" role="status"></div>
      </div>
    );
  }

  return (
    <div className="container mt-4" style={{ maxWidth: '935px' }}>
      {tagParam ? (
        <div>
          <div className="d-flex justify-content-between align-items-center mb-4 pb-3" style={{ borderBottom: '1px solid var(--ig-border)' }}>
            <h3 className="fw-bold mb-0">
              <span style={{ color: 'var(--ig-blue)' }}>{tagParam}</span>
            </h3>
            <button className="ig-btn-outline btn btn-sm rounded-3 fw-bold" onClick={() => navigate('/trending')}>
              Back to Trending
            </button>
          </div>

          {error && <div className="alert alert-danger">{error}</div>}

          {hashtagPosts.length === 0 ? (
            <div className="ig-card p-5 text-center" style={{ color: 'var(--ig-text-secondary)' }}>
              <h4>No posts found with this hashtag</h4>
            </div>
          ) : (
            <div className="row g-1 g-md-2">
              {hashtagPosts.map((post) => {
                const hasMedia = post.mediaList && post.mediaList.length > 0;
                const mainMedia = hasMedia ? post.mediaList[0] : null;
                return (
                  <div key={post.postId} className="col-4">
                    <div className="ig-grid-item" onClick={() => handleOpenPostDetails(post.postId)}>
                      {mainMedia?.mediaType === 'VIDEO' ? (
                        <video src={`${api.defaults.baseURL}/posts/media/${mainMedia.mediaId}`} className="w-100 h-100 object-fit-cover" />
                      ) : mainMedia ? (
                        <img src={`${api.defaults.baseURL}/posts/media/${mainMedia.mediaId}`} alt="Post Media" className="w-100 h-100 object-fit-cover" />
                      ) : null}
                      <div className="ig-grid-overlay">
                        <span><i className="bi bi-heart-fill me-1" /> {post.totalLikes}</span>
                        <span><i className="bi bi-chat-fill me-1" /> {post.totalComments}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div>
          <div className="d-flex justify-content-between align-items-center mb-4 pb-3" style={{ borderBottom: '1px solid var(--ig-border)' }}>
            <h3 className="fw-bold mb-0">Trending</h3>
            <button className="ig-btn-primary btn btn-sm rounded-3 fw-bold px-3" onClick={triggerRecalculate}>
              Recalculate
            </button>
          </div>

          {error && <div className="alert alert-danger">{error}</div>}

          <div className="row">
            {/* Trending Posts */}
            <div className="col-md-8">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-semibold mb-0" style={{ color: 'var(--ig-text-secondary)' }}>Popular Posts</h5>
                <div className="d-flex align-items-center gap-2">
                  <select
                    className="ig-input form-select form-select-sm"
                    style={{ width: '110px' }}
                    value={filterBy}
                    onChange={(e) => setFilterBy(e.target.value)}
                  >
                    <option value="all">All Content</option>
                    <option value="images">Images</option>
                    <option value="videos">Videos</option>
                  </select>
                  <select
                    className="ig-input form-select form-select-sm"
                    style={{ width: '130px' }}
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                  >
                    <option value="score">Trend Score</option>
                    <option value="popularity">Popularity</option>
                    <option value="recency">Recency</option>
                  </select>
                </div>
              </div>
              {getSortedAndFilteredPosts().length === 0 ? (
                <div className="ig-card p-5 text-center" style={{ color: 'var(--ig-text-secondary)' }}>
                  No matching popular posts recorded yet.
                </div>
              ) : (
                <div className="row g-2">
                  {getSortedAndFilteredPosts().map((tp) => {
                    const postDetail = postsDetails[tp.postId];
                    const hasMedia = postDetail && postDetail.mediaList && postDetail.mediaList.length > 0;
                    const mainMedia = hasMedia ? postDetail.mediaList[0] : null;
                    return (
                      <div key={tp.trendingPostId} className="col-6 mb-3">
                        <div className="ig-card overflow-hidden h-100">
                          <div
                            className="position-relative"
                            style={{ aspectRatio: '4/3', background: '#111', cursor: 'pointer' }}
                            onClick={() => handleOpenPostDetails(tp.postId)}
                          >
                            {mainMedia?.mediaType === 'VIDEO' ? (
                              <video src={`${api.defaults.baseURL}/posts/media/${mainMedia.mediaId}`} className="w-100 h-100 object-fit-cover" style={{ position: 'absolute', inset: 0 }} />
                            ) : mainMedia ? (
                              <img src={`${api.defaults.baseURL}/posts/media/${mainMedia.mediaId}`} alt="Post Media" className="w-100 h-100 object-fit-cover" style={{ position: 'absolute', inset: 0 }} />
                            ) : (
                              <div className="d-flex align-items-center justify-content-center h-100" style={{ color: 'var(--ig-text-secondary)' }}>
                                <i className="bi bi-image fs-1" />
                              </div>
                            )}
                          </div>
                          <div className="p-2">
                            <div className="d-flex justify-content-between align-items-center mb-1">
                              <span className="ig-badge-score">#{tp.trendingScore.toFixed(1)}</span>
                              {postDetail && (
                                <span
                                  className="fw-semibold small"
                                  style={{ color: 'var(--ig-blue)', cursor: 'pointer' }}
                                  onClick={() => navigate(`/profile/${postDetail.author.username}`)}
                                >
                                  @{postDetail.author.username}
                                </span>
                              )}
                            </div>
                            {postDetail?.caption && (
                              <p className="small text-truncate mb-1" style={{ color: 'var(--ig-text-secondary)' }}>
                                {postDetail.caption}
                              </p>
                            )}
                            <div className="d-flex gap-3 small" style={{ color: 'var(--ig-text-secondary)' }}>
                              <span><i className="bi bi-heart-fill text-danger me-1" />{tp.totalLikes}</span>
                              <span><i className="bi bi-chat-fill me-1" />{tp.totalComments}</span>
                              <span><i className="bi bi-eye-fill me-1" />{tp.totalViews}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Trending Hashtags */}
            <div className="col-md-4">
              <h5 className="fw-semibold mb-3" style={{ color: 'var(--ig-text-secondary)' }}>Trending Hashtags</h5>
              {trendingHashtags.length === 0 ? (
                <div className="ig-card p-4 text-center" style={{ color: 'var(--ig-text-secondary)' }}>
                  No trending tags.
                </div>
              ) : (
                <div className="ig-card p-3">
                  {trendingHashtags.map((th, idx) => {
                    const displayTag = th.tag
                      ? (th.tag.startsWith('#') ? th.tag : '#' + th.tag)
                      : '#TagID-' + th.hashtagId;
                    const searchTag = th.tag
                      ? (th.tag.startsWith('#') ? th.tag : '#' + th.tag)
                      : 'HashtagId ' + th.hashtagId;
                    return (
                      <div
                        key={th.trendingHashtagId}
                        className="ig-hover-row d-flex align-items-center justify-content-between py-2 px-2"
                        style={{ borderBottom: idx < trendingHashtags.length - 1 ? '1px solid var(--ig-border)' : 'none', cursor: 'pointer' }}
                        onClick={() => navigate(`/trending?tag=${encodeURIComponent(searchTag)}`)}
                      >
                        <div>
                          <div className="fw-bold" style={{ color: 'var(--ig-blue)' }}>{displayTag}</div>
                          <small style={{ color: 'var(--ig-text-secondary)' }}>Score: {th.trendingScore.toFixed(1)}</small>
                        </div>
                        <span className="badge rounded-pill" style={{ backgroundColor: 'var(--ig-hover-bg)', color: 'var(--ig-text-secondary)' }}>{th.usageCount}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Post Details Modal */}
      {selectedPost && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.75)' }}>
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content rounded-4 overflow-hidden border-0 shadow-lg" style={{ backgroundColor: 'var(--ig-card-bg)', color: 'var(--ig-text)' }}>
              <div className="row g-0">
                {/* Media Column */}
                <div className="col-md-7 bg-black position-relative d-flex align-items-center justify-content-center" style={{ minHeight: '400px' }}>
                  {selectedPost.mediaList && selectedPost.mediaList.length > 0 ? (
                    <>
                      {selectedPost.mediaList[modalMediaIndex].mediaType === 'VIDEO' ? (
                        <video key={selectedPost.mediaList[modalMediaIndex].mediaId} src={`${api.defaults.baseURL}/posts/media/${selectedPost.mediaList[modalMediaIndex].mediaId}`} controls className="w-100 h-100" />
                      ) : (
                        <img src={`${api.defaults.baseURL}/posts/media/${selectedPost.mediaList[modalMediaIndex].mediaId}`} alt="Post Media" className="w-100 h-auto" />
                      )}
                      {selectedPost.mediaList.length > 1 && (
                        <>
                          <button className="btn btn-dark btn-sm rounded-circle position-absolute start-0 ms-2" style={{ opacity: 0.7, top: '50%', transform: 'translateY(-50%)', zIndex: 10 }}
                            onClick={() => setModalMediaIndex((prev) => (prev - 1 + selectedPost.mediaList.length) % selectedPost.mediaList.length)}>
                            <i className="bi bi-chevron-left" />
                          </button>
                          <button className="btn btn-dark btn-sm rounded-circle position-absolute end-0 me-2" style={{ opacity: 0.7, top: '50%', transform: 'translateY(-50%)', zIndex: 10 }}
                            onClick={() => setModalMediaIndex((prev) => (prev + 1) % selectedPost.mediaList.length)}>
                            <i className="bi bi-chevron-right" />
                          </button>
                          <div className="position-absolute bottom-0 start-50 translate-middle-x mb-2 d-flex gap-1">
                            {selectedPost.mediaList.map((_, i) => (
                              <span key={i} className="rounded-circle" style={{ width: '6px', height: '6px', backgroundColor: i === modalMediaIndex ? '#fff' : 'rgba(255,255,255,0.4)' }} />
                            ))}
                          </div>
                        </>
                      )}
                    </>
                  ) : null}
                </div>

                {/* Details */}
                <div className="col-md-5 d-flex flex-column" style={{ maxHeight: '600px', backgroundColor: 'var(--ig-card-bg)' }}>
                  <div className="ig-post-header" style={{ borderBottom: '1px solid var(--ig-border)' }}>
                    <div className="d-flex align-items-center" style={{ cursor: 'pointer' }} onClick={() => navigate(`/profile/${selectedPost.author.username}`)}>
                      <div className="ig-avatar me-2" style={{ width: '34px', height: '34px', fontSize: '0.75rem' }}>
                        {selectedPost.author.username.substring(0, 2).toUpperCase()}
                      </div>
                      <span className="fw-semibold">{selectedPost.author.username}</span>
                    </div>
                    <button type="button" className="btn-close" onClick={() => setSelectedPost(null)} />
                  </div>

                  <div className="p-3 flex-grow-1 overflow-auto small" style={{ height: '300px' }}>
                    <div className="mb-3">
                      <span className="fw-bold me-2">{selectedPost.author.username}</span>
                      <span>{selectedPost.caption}</span>
                    </div>
                    <hr style={{ borderColor: 'var(--ig-border)' }} />
                    {postComments.map((c, idx) => (
                      <div key={idx} className="mb-2">
                        <span className="fw-bold me-2">{c.username || `User ${c.userId}`}</span>
                        <span>{c.comment}</span>
                      </div>
                    ))}
                  </div>

                  <div className="ig-post-actions" style={{ borderTop: '1px solid var(--ig-border)', padding: '4px 8px 0' }}>
                    <div className="d-flex">
                      <button className="ig-action-btn" onClick={() => handleLikeToggle(selectedPost)}>
                        <i className={`bi ${selectedPost.likedByUser ? 'bi-heart-fill text-danger' : 'bi-heart'}`} />
                      </button>
                      <button className="ig-action-btn">
                        <i className="bi bi-chat" />
                      </button>
                    </div>
                    <button className="ig-action-btn" onClick={() => handleSaveToggle(selectedPost)}>
                      <i className={`bi ${selectedPost.savedByUser ? 'bi-bookmark-fill' : 'bi-bookmark'}`} style={selectedPost.savedByUser ? { color: 'var(--ig-blue)' } : {}} />
                    </button>
                  </div>
                  <div className="px-3 pb-1">
                    <div className="fw-bold small mb-1">{selectedPost.totalLikes} likes</div>
                    <div className="small" style={{ color: 'var(--ig-text-secondary)' }}>{selectedPost.totalViews} views &bull; {selectedPost.totalSaves} saves</div>
                  </div>

                  <form onSubmit={handleAddComment} className="ig-comment-row">
                    <input
                      type="text"
                      placeholder="Add a comment..."
                      value={commentInput}
                      onChange={(e) => setCommentInput(e.target.value)}
                    />
                    <button type="submit" disabled={!commentInput.trim()}>Post</button>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Trending;
