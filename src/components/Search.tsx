import React, { useState, useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '../store';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

interface UserSearchResult {
  userId: number;
  username: string;
  fullName: string;
  bio?: string;
  profilepic?: string;
}

interface HashtagResult {
  hashtagId: number;
  tag: string;
  usageCount: number;
}

interface HistoryItem {
  id: number;
  userId: number;
  searchedUserId?: number;
  searchedKeyword?: string;
  searchedAt: string;
}

const Search: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useSelector((state: RootState) => state.auth);

  const [query, setQuery] = useState<string>('');
  const [users, setUsers] = useState<UserSearchResult[]>([]);
  const [hashtags, setHashtags] = useState<HashtagResult[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const lastFetchedQueryRef = useRef<string>('');

  const [bookmarks, setBookmarks] = useState<string[]>(() => {
    const saved = localStorage.getItem('search_bookmarks');
    return saved ? JSON.parse(saved) : [];
  });
  const [sortBy, setSortBy] = useState<string>('relevance');

  const toggleBookmark = (keyword: string) => {
    let next;
    if (bookmarks.includes(keyword)) {
      next = bookmarks.filter((b) => b !== keyword);
    } else {
      next = [...bookmarks, keyword];
    }
    setBookmarks(next);
    localStorage.setItem('search_bookmarks', JSON.stringify(next));
  };

  const getSortedUsers = () => {
    const list = [...users];
    if (sortBy === 'alphabetical') {
      return list.sort((a, b) => a.username.localeCompare(b.username));
    }
    if (sortBy === 'popularity') {
      return list.sort((a, b) => b.fullName.length - a.fullName.length);
    }
    return list;
  };

  const getSortedHashtags = () => {
    const list = [...hashtags];
    if (sortBy === 'popularity') {
      return list.sort((a, b) => b.usageCount - a.usageCount);
    }
    if (sortBy === 'alphabetical') {
      return list.sort((a, b) => a.tag.localeCompare(b.tag));
    }
    return list;
  };

  const fetchHistory = async () => {
    if (!user) return;
    try {
      const response = await api.get(`/search/history/${user.userId}`);
      setHistory(response.data);
    } catch (err) {
      console.error('Failed to load search history', err);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [user]);

  useEffect(() => {
    let active = true;

    if (!query.trim()) {
      setUsers([]);
      setHashtags([]);
      setLoading(false);
      lastFetchedQueryRef.current = '';
      return;
    }

    setLoading(true);
    const delayDebounceFn = setTimeout(async () => {
      if (query === lastFetchedQueryRef.current) {
        if (active) setLoading(false);
        return;
      }

      try {
        lastFetchedQueryRef.current = query;
        if (query.startsWith('#')) {
          const tag = query.substring(1);
          const res = await api.get(`/search/hashtag`, { params: { tag } });
          if (active) {
            setHashtags(res.data);
            setUsers([]);
          }
        } else {
          const res = await api.get(`/users/search`, { params: { query } });
          if (active) {
            setUsers(res.data);
            setHashtags([]);
          }
        }
      } catch (err) {
        console.error('Debounced search failed', err);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }, 400);

    return () => {
      active = false;
      clearTimeout(delayDebounceFn);
    };
  }, [query]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    try {
      const isNewQuery = query !== lastFetchedQueryRef.current;
      lastFetchedQueryRef.current = query;

      if (query.startsWith('#')) {
        const tag = query.substring(1);
        if (isNewQuery) {
          const res = await api.get(`/search/hashtag`, { params: { tag } });
          setHashtags(res.data);
          setUsers([]);
        }

        await api.post(`/search/history`, null, {
          params: { userId: user.userId, keyword: query }
        });
      } else {
        if (isNewQuery) {
          const res = await api.get(`/users/search`, { params: { query } });
          setUsers(res.data);
          setHashtags([]);
        }

        await api.post(`/search/history`, null, {
          params: { userId: user.userId, keyword: query }
        });
      }
      fetchHistory();
    } catch (err) {
      console.error('Search failed', err);
    } finally {
      setLoading(false);
    }
  };

  const handleUserClick = async (clickedUser: UserSearchResult) => {
    try {
      
      await api.post(`/search/history`, null, {
        params: { userId: user.userId, searchedUserId: clickedUser.userId, keyword: clickedUser.username }
      });
      navigate(`/profile/${clickedUser.username}`);
    } catch (err) {
      console.error(err);
      navigate(`/profile/${clickedUser.username}`);
    }
  };

  const handleHashtagClick = (tag: string) => {
    navigate(`/trending?tag=${encodeURIComponent(tag)}`);
  };

  const handleClearHistory = async () => {
    try {
      await api.delete(`/search/history/${user.userId}`);
      setHistory([]);
    } catch (err) {
      console.error('Failed to clear search history', err);
    }
  };

  return (
    <div className="container mt-4" style={{ maxWidth: '600px' }}>
      <div className="ig-card p-4">
        <h4 className="fw-bold mb-4 text-center">Search</h4>

        <form onSubmit={handleSearch} className="mb-4">
          <div className="position-relative">
            <span className="position-absolute top-50 start-0 translate-middle-y ms-3 text-muted" style={{ zIndex: 10 }}>
              {loading ? (
                <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
              ) : (
                <i className="bi bi-search fs-5" />
              )}
            </span>
            <input
              type="text"
              className="ig-input form-control w-100"
              style={{ paddingLeft: '42px', paddingRight: '120px' }}
              placeholder="Search users or hashtags (e.g. #nature)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              id="search-input"
            />
            {query.trim() && (
              <button 
                type="button" 
                className="btn btn-sm border-0 position-absolute end-0 top-50 translate-middle-y me-2 fw-bold text-gradient"
                onClick={() => toggleBookmark(query)}
                style={{ fontSize: '0.8rem', zIndex: 10 }}
              >
                <i className={`bi ${bookmarks.includes(query) ? 'bi-star-fill text-warning' : 'bi-star'} me-1`} />
                {bookmarks.includes(query) ? 'Saved' : 'Save'}
              </button>
            )}
          </div>
        </form>

        {/* Results Section */}
        {(users.length > 0 || hashtags.length > 0) && (
          <div className="mb-4 pb-3 border-bottom" style={{ borderColor: 'var(--ig-border)' }}>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h6 className="fw-bold text-muted mb-0" style={{ fontSize: '0.86rem' }}>Search Results</h6>
              <div className="d-flex align-items-center gap-2">
                <span className="small text-muted" style={{ fontSize: '0.78rem' }}>Sort By:</span>
                <select 
                  className="form-select form-select-sm rounded-3" 
                  style={{ width: '130px', fontSize: '0.78rem' }}
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="relevance">Relevance</option>
                  <option value="popularity">Popularity</option>
                  <option value="alphabetical">Alphabetical</option>
                </select>
              </div>
            </div>
            
            <div className="d-flex flex-column gap-2">
              {/* Users */}
              {getSortedUsers().map((u) => (
                <div
                  key={u.userId}
                  className="d-flex align-items-center justify-content-between p-2 ig-hover-row"
                  onClick={() => handleUserClick(u)}
                >
                  <div className="d-flex align-items-center gap-3">
                    <img
                      src={`http://localhost:9003/api/auth/profile-picture/${u.userId}`}
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(u.username)}&background=random&size=100`;
                      }}
                      className="rounded-circle object-fit-cover"
                      style={{ width: '44px', height: '44px' }}
                      alt=""
                    />
                    <div>
                      <div className="fw-bold small" style={{ fontSize: '0.88rem' }}>{u.username}</div>
                      <div className="text-muted small" style={{ fontSize: '0.78rem' }}>{u.fullName}</div>
                      {u.bio && <div className="text-muted text-truncate" style={{ maxWidth: '280px', fontSize: '0.72rem' }}>{u.bio}</div>}
                    </div>
                  </div>
                  <button className="btn btn-sm btn-outline-primary border-0 fw-bold" style={{ fontSize: '0.78rem' }}>
                    View
                  </button>
                </div>
              ))}

              {/* Hashtags */}
              {getSortedHashtags().map((h) => (
                <div
                  key={h.hashtagId}
                  className="d-flex align-items-center justify-content-between p-2 ig-hover-row"
                  onClick={() => handleHashtagClick(h.tag)}
                >
                  <div className="d-flex align-items-center gap-3">
                    <div className="rounded-circle bg-primary-subtle text-primary d-flex align-items-center justify-content-center" style={{ width: '44px', height: '44px' }}>
                      <i className="bi bi-hash fs-4" />
                    </div>
                    <div>
                      <div className="fw-bold text-lowercase" style={{ fontSize: '0.88rem' }}>#{h.tag}</div>
                      <div className="text-muted small" style={{ fontSize: '0.78rem' }}>{h.usageCount.toLocaleString()} posts</div>
                    </div>
                  </div>
                  <button className="btn btn-sm btn-outline-primary border-0 fw-bold" style={{ fontSize: '0.78rem' }}>
                    Explore
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Bookmarked / Saved Searches Section */}
        {bookmarks.length > 0 && (
          <div className="mb-4 pb-3 border-bottom" style={{ borderColor: 'var(--ig-border)' }}>
            <h6 className="fw-bold text-muted mb-3" style={{ fontSize: '0.86rem' }}>
              <i className="bi bi-star-fill text-warning me-1.5" />
              Bookmarked
            </h6>
            <div className="d-flex flex-wrap gap-2">
              {bookmarks.map((b) => (
                <span 
                  key={b} 
                  className="badge bg-secondary-subtle text-dark border px-3 py-2 rounded-pill d-flex align-items-center gap-2 cursor-pointer transition-opacity hover-opacity-75"
                  style={{ fontSize: '0.8rem', border: '1px solid var(--ig-border)' }}
                >
                  <span 
                    onClick={() => {
                      setQuery(b);
                      lastFetchedQueryRef.current = b;
                      const isHashtag = b.startsWith('#');
                      if (isHashtag) {
                        api.get(`/search/hashtag`, { params: { tag: b.substring(1) } }).then(res => {
                          setHashtags(res.data);
                          setUsers([]);
                        });
                      } else {
                        api.get(`/users/search`, { params: { query: b } }).then(res => {
                          setUsers(res.data);
                          setHashtags([]);
                        });
                      }
                    }}
                  >
                    {b}
                  </span>
                  <i 
                    className="bi bi-x-circle-fill text-muted cursor-pointer" 
                    onClick={() => toggleBookmark(b)} 
                  />
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Search History Section */}
        <div>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="fw-bold text-muted mb-0" style={{ fontSize: '0.86rem' }}>Recent Searches</h6>
            {history.length > 0 && (
              <button 
                className="btn btn-link btn-sm text-danger text-decoration-none fw-bold p-0" 
                style={{ fontSize: '0.78rem' }}
                onClick={handleClearHistory}
              >
                Clear All
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="text-center py-4 text-muted small">No recent searches</div>
          ) : (
            <div className="d-flex flex-column gap-1.5">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="d-flex align-items-center justify-content-between p-2 ig-hover-row"
                >
                  <div className="d-flex align-items-center gap-3">
                    <div className="rounded-circle bg-body-secondary text-secondary d-flex align-items-center justify-content-center" style={{ width: '40px', height: '40px' }}>
                      <i className="bi bi-clock-history fs-5" />
                    </div>
                    <div>
                      <div className="fw-bold" style={{ fontSize: '0.86rem' }}>{item.searchedKeyword}</div>
                      <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                        {new Date(item.searchedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      </div>
                    </div>
                  </div>
                  
                  <div className="d-flex gap-2">
                    {item.searchedKeyword && !item.searchedKeyword.startsWith('#') && (
                      <button
                        className="btn btn-sm btn-outline-primary border-0 fw-bold"
                        style={{ fontSize: '0.78rem' }}
                        onClick={() => navigate(`/profile/${item.searchedKeyword}`)}
                      >
                        View
                      </button>
                    )}
                    {item.searchedKeyword && item.searchedKeyword.startsWith('#') && (
                      <button
                        className="btn btn-sm btn-outline-primary border-0 fw-bold"
                        style={{ fontSize: '0.78rem' }}
                        onClick={() => handleHashtagClick(item.searchedKeyword!)}
                      >
                        Explore
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Search;
