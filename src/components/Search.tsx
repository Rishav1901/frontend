import React, { useState, useEffect } from 'react';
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

  // Load Search History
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

  // Handle Search Input
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    try {
      if (query.startsWith('#')) {
        // Search Hashtags
        const tag = query.substring(1);
        const res = await api.get(`/search/hashtag`, { params: { tag } });
        setHashtags(res.data);
        setUsers([]);

        // Save history (keyword search)
        await api.post(`/search/history`, null, {
          params: { userId: user.userId, keyword: query }
        });
      } else {
        // Search Users
        const res = await api.get(`/users/search`, { params: { query } });
        setUsers(res.data);
        setHashtags([]);

        // Save history (keyword search)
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

  // Click on a user result
  const handleUserClick = async (clickedUser: UserSearchResult) => {
    try {
      // Save specific user to history
      await api.post(`/search/history`, null, {
        params: { userId: user.userId, searchedUserId: clickedUser.userId, keyword: clickedUser.username }
      });
      navigate(`/profile/${clickedUser.username}`);
    } catch (err) {
      console.error(err);
      navigate(`/profile/${clickedUser.username}`);
    }
  };

  // Click on hashtag result
  const handleHashtagClick = (tag: string) => {
    navigate(`/trending?tag=${encodeURIComponent(tag)}`);
  };

  // Clear all history
  const handleClearHistory = async () => {
    try {
      await api.delete(`/search/history/${user.userId}`);
      setHistory([]);
    } catch (err) {
      console.error('Failed to clear search history', err);
    }
  };

  return (
    <div className="container mt-5" style={{ maxWidth: '600px' }}>
      <div className="ig-card p-4">
        <h3 className="fw-bold mb-4 text-center">Search</h3>

        <form onSubmit={handleSearch} className="mb-4">
          <div className="input-group">
            <input
              type="text"
              className="ig-input form-control rounded-start-3"
              placeholder="Search users, or use # for hashtags (e.g. #nature)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              id="search-input"
            />
            <button className="ig-btn-primary btn rounded-end-3 px-4" type="submit" id="search-submit" disabled={loading}>
              {loading ? <span className="spinner-border spinner-border-sm" /> : <i className="bi bi-search" />}
            </button>
          </div>
          {query.trim() && (
            <div className="d-flex justify-content-end mt-2">
              <button 
                type="button" 
                className={`btn btn-sm ${bookmarks.includes(query) ? 'btn-warning' : 'btn-outline-warning'} rounded-pill fw-bold px-3`}
                onClick={() => toggleBookmark(query)}
              >
                <i className={`bi ${bookmarks.includes(query) ? 'bi-star-fill' : 'bi-star'} me-1`} />
                {bookmarks.includes(query) ? 'Bookmarked' : 'Bookmark Search'}
              </button>
            </div>
          )}
        </form>

        {/* Results Section */}
        {(users.length > 0 || hashtags.length > 0) && (
          <div className="mb-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="fw-semibold text-muted mb-0">Search Results</h5>
              <div className="d-flex align-items-center gap-2">
                <span className="small text-muted">Sort By:</span>
                <select 
                  className="form-select form-select-sm rounded-3" 
                  style={{ width: '130px' }}
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="relevance">Relevance</option>
                  <option value="popularity">Popularity</option>
                  <option value="alphabetical">Alphabetical</option>
                </select>
              </div>
            </div>
            
            {/* Users */}
            {getSortedUsers().map((u) => (
              <div
                key={u.userId}
                className="d-flex align-items-center p-2 rounded-3 hover-bg cursor-pointer border-bottom"
                onClick={() => handleUserClick(u)}
                style={{ cursor: 'pointer' }}
              >
                <div style={{ position: 'relative', width: '45px', height: '45px' }} className="me-3">
                  <img
                    src={`http://localhost:9003/api/auth/profile-picture/${u.userId}`}
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                      const fallback = (e.target as HTMLImageElement).nextElementSibling;
                      if (fallback) fallback.classList.remove('d-none');
                    }}
                    className="rounded-circle object-fit-cover"
                    style={{ width: '45px', height: '45px' }}
                    alt=""
                  />
                  <div
                    className="rounded-circle bg-secondary text-white d-flex align-items-center justify-content-center fw-bold d-none"
                    style={{ width: '45px', height: '45px', fontSize: '1.1rem' }}
                  >
                    {u.username.substring(0, 2).toUpperCase()}
                  </div>
                </div>
                <div>
                  <div className="fw-bold">{u.username}</div>
                  <div className="text-muted small mb-0">{u.fullName}</div>
                  {u.bio && <div className="text-muted small text-truncate" style={{ maxWidth: '350px', fontSize: '0.8rem' }}>{u.bio}</div>}
                </div>
              </div>
            ))}

            {/* Hashtags */}
            {getSortedHashtags().map((h) => (
              <div
                key={h.hashtagId}
                className="d-flex align-items-center justify-content-between p-2 rounded-3 border-bottom cursor-pointer"
                onClick={() => handleHashtagClick(h.tag)}
                style={{ cursor: 'pointer' }}
              >
                <div className="d-flex align-items-center">
                  <div className="rounded-circle bg-primary-subtle text-primary d-flex align-items-center justify-content-center me-3" style={{ width: '45px', height: '45px' }}>
                    <i className="bi bi-hash fs-4" />
                  </div>
                  <div className="fw-bold">{h.tag}</div>
                </div>
                <span className="badge bg-secondary rounded-pill">{h.usageCount} posts</span>
              </div>
            ))}
          </div>
        )}

        {/* Bookmarked / Saved Searches Section */}
        {bookmarks.length > 0 && (
          <div className="mb-4 pt-3 border-top">
            <h5 className="fw-semibold text-muted mb-3">
              <i className="bi bi-star-fill text-warning me-2" />
              Bookmarked Searches
            </h5>
            <div className="d-flex flex-wrap gap-2">
              {bookmarks.map((b) => (
                <div key={b} className="p-2 border rounded-pill d-flex align-items-center gap-2" style={{ backgroundColor: 'var(--ig-hover-bg)', color: 'var(--ig-text)', borderColor: 'var(--ig-border) !important' }}>
                  <span 
                    className="cursor-pointer fw-bold text-decoration-none" 
                    style={{ cursor: 'pointer' }}
                    onClick={() => {
                      setQuery(b);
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
                    style={{ cursor: 'pointer' }}
                    onClick={() => toggleBookmark(b)} 
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Search History Section */}
        <div className="pt-3 border-top">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="fw-semibold text-muted mb-0">Recent Searches</h5>
            {history.length > 0 && (
              <button className="btn btn-link btn-sm text-danger text-decoration-none fw-bold" onClick={handleClearHistory}>
                Clear All
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="text-center py-4 text-muted small">No recent searches</div>
          ) : (
            <div className="d-flex flex-column gap-2">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="d-flex align-items-center justify-content-between p-2 rounded-3 hover-bg border-bottom"
                >
                  <div className="d-flex align-items-center">
                    <i className="bi bi-clock-history text-muted me-3 fs-5" />
                    <div>
                      <span className="fw-bold">{item.searchedKeyword || 'User Search'}</span>
                      <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                        {new Date(item.searchedAt).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                  {item.searchedKeyword && !item.searchedKeyword.startsWith('#') && (
                    <button
                      className="btn btn-sm btn-outline-primary"
                      onClick={() => navigate(`/profile/${item.searchedKeyword}`)}
                    >
                      View
                    </button>
                  )}
                  {item.searchedKeyword && item.searchedKeyword.startsWith('#') && (
                    <button
                      className="btn btn-sm btn-outline-primary"
                      onClick={() => handleHashtagClick(item.searchedKeyword!)}
                    >
                      View
                    </button>
                  )}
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
